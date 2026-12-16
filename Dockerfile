# SimpleBooks in one image: the server, which also serves the app's built pages from wwwroot so
# both share one address. Render builds it from render.yaml. It listens on port 8080.

FROM node:26-alpine AS client
WORKDIR /client
COPY client/package.json client/package-lock.json ./
RUN npm ci
COPY client/ ./
RUN npm run build

FROM mcr.microsoft.com/dotnet/sdk:10.0 AS server
WORKDIR /server
COPY server/global.json ./
COPY server/SimpleBooks.Api/SimpleBooks.Api.csproj SimpleBooks.Api/
RUN dotnet restore SimpleBooks.Api/SimpleBooks.Api.csproj
COPY server/SimpleBooks.Api/ SimpleBooks.Api/
RUN dotnet publish SimpleBooks.Api/SimpleBooks.Api.csproj --configuration Release --no-restore --output /app

FROM mcr.microsoft.com/dotnet/aspnet:10.0
WORKDIR /app
COPY --from=server /app ./
COPY --from=client /client/dist ./wwwroot
ENV ASPNETCORE_HTTP_PORTS=8080
EXPOSE 8080
USER $APP_UID
ENTRYPOINT ["dotnet", "SimpleBooks.Api.dll"]
