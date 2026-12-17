FROM mcr.microsoft.com/dotnet/sdk:8.0 AS build
WORKDIR /src
COPY backend/ExamGuru.Domain/ backend/ExamGuru.Domain/
COPY backend/ExamGuru.Infrastructure/ backend/ExamGuru.Infrastructure/
COPY backend/ExamGuru.Api/ backend/ExamGuru.Api/
RUN dotnet restore backend/ExamGuru.Api/ExamGuru.Api.csproj
RUN dotnet publish backend/ExamGuru.Api/ExamGuru.Api.csproj -c Release -o /app/publish
FROM mcr.microsoft.com/dotnet/aspnet:8.0
WORKDIR /app
COPY --from=build /app/publish .
EXPOSE 8080
ENTRYPOINT ["dotnet", "ExamGuru.Api.dll"]
