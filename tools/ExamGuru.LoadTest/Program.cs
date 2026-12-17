using System.Collections.Concurrent;
using System.Diagnostics;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;

var options = LoadOptions.Parse(args);
Console.WriteLine($"ExamGuru load test: {options.Users} candidates -> {options.BaseUrl}");
Console.WriteLine($"Scenario: {options.Scenario}; answers/candidate: {options.AnswersPerCandidate}");

using var handler = new SocketsHttpHandler
{
    MaxConnectionsPerServer = Math.Max(400, options.Users + 50),
    PooledConnectionLifetime = TimeSpan.FromMinutes(10),
    ConnectTimeout = TimeSpan.FromSeconds(10)
};
using var client = new HttpClient(handler)
{
    BaseAddress = new Uri(options.BaseUrl.TrimEnd('/') + "/"),
    Timeout = TimeSpan.FromSeconds(30)
};

var metrics = new Metrics();
var loginGate = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
var submitGate = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
var readyForLogin = 0;
var readyToSubmit = 0;

var tasks = Enumerable.Range(1, options.Users).Select(async i =>
{
    var examNumber = $"LT{i:0000}";
    try
    {
        if (options.Scenario == "login-surge")
        {
            if (Interlocked.Increment(ref readyForLogin) == options.Users)
                loginGate.TrySetResult();
            await loginGate.Task.WaitAsync(TimeSpan.FromSeconds(30));
        }
        else
        {
            await Task.Delay(Random.Shared.Next(0, Math.Max(1, options.RampSeconds * 1000)), CancellationToken.None);
        }

        var login = await Timed("login", () => client.PostAsJsonAsync("api/auth/candidate-login", new
        {
            examinationNumber = examNumber,
            password = options.Password
        }), metrics);
        login.EnsureSuccessStatusCode();
        var loginJson = await login.Content.ReadFromJsonAsync<JsonElement>();
        var token = loginJson.GetProperty("accessToken").GetString()!;

        using var authClient = new HttpClient(handler, disposeHandler: false)
        {
            BaseAddress = client.BaseAddress,
            Timeout = TimeSpan.FromSeconds(30)
        };
        authClient.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);

        var allocations = await Timed("load-exam", () => authClient.GetAsync("api/examination-candidates/my"), metrics);
        allocations.EnsureSuccessStatusCode();
        var allocationJson = await allocations.Content.ReadFromJsonAsync<JsonElement>();
        var firstAllocation = allocationJson.EnumerateArray().First();
        var allocationId = ReadGuid(firstAllocation, "allocationId", "id");

        var start = await Timed("start", () => authClient.PostAsJsonAsync("api/examination-sessions/start-my", new
        {
            examinationCandidateId = allocationId,
            workstationIdentifier = $"LOAD-{i:0000}"
        }), metrics);
        start.EnsureSuccessStatusCode();
        var startJson = await start.Content.ReadFromJsonAsync<JsonElement>();
        var sessionId = ReadGuid(startJson, "id");

        var questionsResponse = await Timed("questions", () => authClient.GetAsync($"api/examination-sessions/{sessionId}/questions"), metrics);
        questionsResponse.EnsureSuccessStatusCode();
        var questions = (await questionsResponse.Content.ReadFromJsonAsync<JsonElement>()).EnumerateArray().ToArray();

        var heartbeat = await Timed("heartbeat", () => authClient.PatchAsJsonAsync($"api/examination-sessions/{sessionId}/heartbeat", new
        {
            workstationIdentifier = $"LOAD-{i:0000}"
        }), metrics);
        heartbeat.EnsureSuccessStatusCode();

        var answerCount = Math.Min(options.AnswersPerCandidate, questions.Length);
        for (var q = 0; q < answerCount; q++)
        {
            var question = questions[q];
            var questionId = ReadGuid(question, "id");
            var optionsArray = question.GetProperty("options").EnumerateArray().ToArray();
            var option = optionsArray[Random.Shared.Next(0, optionsArray.Length)];
            var optionId = ReadGuid(option, "id");
            var answer = await Timed("answer", () => authClient.PostAsJsonAsync($"api/examination-sessions/{sessionId}/answers", new
            {
                questionId,
                selectedOptionId = optionId
            }), metrics);
            answer.EnsureSuccessStatusCode();

            if (q > 0 && q % 10 == 0)
            {
                var hb = await Timed("heartbeat", () => authClient.PatchAsJsonAsync($"api/examination-sessions/{sessionId}/heartbeat", new { workstationIdentifier = $"LOAD-{i:0000}" }), metrics);
                hb.EnsureSuccessStatusCode();
            }

            if (options.ThinkMilliseconds > 0)
                await Task.Delay(Random.Shared.Next(Math.Max(0, options.ThinkMilliseconds / 2), options.ThinkMilliseconds + 1));
        }

        if (options.Scenario == "submission-surge")
        {
            if (Interlocked.Increment(ref readyToSubmit) == options.Users)
                submitGate.TrySetResult();
            await submitGate.Task.WaitAsync(TimeSpan.FromSeconds(60));
        }

        var submit = await Timed("submit", () => authClient.PostAsync($"api/examination-sessions/{sessionId}/submit", null), metrics);
        submit.EnsureSuccessStatusCode();
        metrics.Success();
    }
    catch (Exception ex)
    {
        // Never leave other candidates waiting forever at a surge barrier if one candidate fails first.
        if (options.Scenario == "login-surge") loginGate.TrySetException(new InvalidOperationException($"{examNumber} failed before/during login surge.", ex));
        if (options.Scenario == "submission-surge") submitGate.TrySetException(new InvalidOperationException($"{examNumber} failed before/during submission surge.", ex));
        metrics.Failure(examNumber, ex.Message);
    }
}).ToArray();

var wall = Stopwatch.StartNew();
await Task.WhenAll(tasks);
wall.Stop();
metrics.Print(wall.Elapsed, options.Users);
Environment.ExitCode = metrics.Failures == 0 ? 0 : 2;

static Guid ReadGuid(JsonElement element, params string[] names)
{
    foreach (var name in names)
        if (element.TryGetProperty(name, out var value) && Guid.TryParse(value.GetString(), out var id)) return id;
    throw new InvalidOperationException($"Expected GUID property: {string.Join("/", names)}");
}

static async Task<HttpResponseMessage> Timed(string operation, Func<Task<HttpResponseMessage>> action, Metrics metrics)
{
    var sw = Stopwatch.StartNew();
    try
    {
        var response = await action();
        sw.Stop();
        metrics.Record(operation, sw.Elapsed.TotalMilliseconds, (int)response.StatusCode);
        return response;
    }
    catch
    {
        sw.Stop();
        metrics.Record(operation, sw.Elapsed.TotalMilliseconds, 0);
        throw;
    }
}

sealed class Metrics
{
    private readonly ConcurrentDictionary<string, ConcurrentBag<double>> _times = new();
    private readonly ConcurrentDictionary<string, int> _httpErrors = new();
    private readonly ConcurrentQueue<string> _errors = new();
    private int _successes;
    public int Failures => _errors.Count;
    public void Success() => Interlocked.Increment(ref _successes);
    public void Failure(string user, string error) => _errors.Enqueue($"{user}: {error}");
    public void Record(string op, double ms, int status)
    {
        _times.GetOrAdd(op, _ => new()).Add(ms);
        if (status == 0 || status >= 400) _httpErrors.AddOrUpdate($"{op}:{status}", 1, (_, v) => v + 1);
    }
    public void Print(TimeSpan elapsed, int users)
    {
        Console.WriteLine($"\nCompleted in {elapsed.TotalSeconds:N1}s. Candidate success: {_successes}/{users}; failures: {Failures}");
        Console.WriteLine("Operation          Count      Avg ms      P95 ms      Max ms");
        foreach (var pair in _times.OrderBy(x => x.Key))
        {
            var a = pair.Value.OrderBy(x => x).ToArray();
            var p95 = a[Math.Clamp((int)Math.Ceiling(a.Length * .95) - 1, 0, a.Length - 1)];
            Console.WriteLine($"{pair.Key,-16}{a.Length,7}{a.Average(),12:N1}{p95,12:N1}{a[^1],12:N1}");
        }
        if (!_httpErrors.IsEmpty)
        {
            Console.WriteLine("HTTP errors:");
            foreach (var e in _httpErrors.OrderBy(x => x.Key)) Console.WriteLine($"  {e.Key} = {e.Value}");
        }
        foreach (var e in _errors.Take(10)) Console.WriteLine("ERROR " + e);
    }
}

sealed record LoadOptions(string BaseUrl, int Users, string Password, string Scenario, int AnswersPerCandidate, int RampSeconds, int ThinkMilliseconds)
{
    public static LoadOptions Parse(string[] args)
    {
        string Get(string name, string fallback) => args.SkipWhile(x => x != name).Skip(1).FirstOrDefault() ?? fallback;
        var url = Get("--url", "http://localhost:5000");
        var users = int.Parse(Get("--users", "50"));
        if (users is < 1 or > 350) throw new ArgumentOutOfRangeException("--users", "Use 1-350 candidates.");
        var scenario = Get("--scenario", "realistic").ToLowerInvariant();
        if (scenario is not ("realistic" or "login-surge" or "submission-surge")) throw new ArgumentException("Scenario must be realistic, login-surge, or submission-surge.");
        var answers = int.Parse(Get("--answers", "30"));
        if (answers < 0) throw new ArgumentOutOfRangeException("--answers", "Answers must be zero or greater.");
        var ramp = int.Parse(Get("--ramp-seconds", "30"));
        if (ramp < 0) throw new ArgumentOutOfRangeException("--ramp-seconds", "Ramp seconds must be zero or greater.");
        var think = int.Parse(Get("--think-ms", "250"));
        if (think < 0) throw new ArgumentOutOfRangeException("--think-ms", "Think time must be zero or greater.");
        return new(url, users, Get("--password", "ExamGuruDemo123!"), scenario, answers, ramp, think);
    }
}
