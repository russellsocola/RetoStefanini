import { APIGatewayProxyEvent } from "aws-lambda";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, PutCommand, QueryCommand } from "@aws-sdk/lib-dynamodb";
import { planetCoordinates } from "../resources/planetCoordinates"
import { PersonInfo } from "../interface/PersonInfo";
import { WeatherInfo } from "../interface/WeatherInfo";
import { PlanetInfo } from "../interface/PlanetsInfo";

const TABLE = process.env.TABLE || "";
const client = DynamoDBDocumentClient.from(new DynamoDBClient({}));

const CACHE_TTL_MINUTES = 30;

export const handler = async (event: APIGatewayProxyEvent) => {
    try {
        const name = event?.pathParameters?.name;
        if (!name) {
            return {
                statusCode: 400,
                body: JSON.stringify({ error: "Se necesita el parametro 'name'" }),
            };
        };

        // Buscar en cache
        const cacheCheck = await client.send(
            new QueryCommand({
                TableName: TABLE,
                IndexName: "name-index",
                KeyConditionExpression: "#name = :name AND #type = :type",
                ExpressionAttributeNames: {
                    "#name": "name",
                    "#type": "type",
                },
                ExpressionAttributeValues: {
                    ":name": name,
                    ":type": "fusion",
                },
                Limit: 1,
                ScanIndexForward: false,
            })
        );

        const cachedItem = cacheCheck.Items?.[0];
        if (cachedItem) {
            const ageMinutes =
                (Date.now() - new Date(cachedItem.createdAt).getTime()) / (1000 * 60);
            if (ageMinutes < CACHE_TTL_MINUTES) {
                console.log("CACHE HIT");
                return {
                    statusCode: 200,
                    body: JSON.stringify({
                        character: {
                            id: cachedItem.id,
                            name: cachedItem.name,
                            gender: cachedItem.gender,
                            birth_year: cachedItem.birth_year,
                            homeworld: cachedItem.homeworld,
                        },
                        weather: cachedItem.weather,
                        cache: true,
                    }),
                };
            }
        }

        console.log("Cache invalido,consultando APIs...");


        // Obtener personaje de SWAPI
        const personRes = await fetch(`https://swapi.online/api/people?search=${name}`);
        if (!personRes.ok) {
            throw new Error(`Error al obtener la persona con id ${name}`);
        };
        const personJson = await personRes.json();
        const person: PersonInfo | undefined = personJson.results?.[0];

        if (!person) {
            return {
                statusCode: 404,
                body: JSON.stringify({ error: `No se encontró ningún personaje con el nombre ${name}` }),
            };
        };




        // Obtener planeta
        const requestPlanet = await fetch(`https://swapi.online/api/planets?id=${person?.homeworld}`);
        if (!requestPlanet.ok) {
            throw new Error(`No se encontro un planeta con el Id ${person?.homeworld}`)
        };
        const planetJson = await requestPlanet.json();
        const planetInfo: PlanetInfo = planetJson.result;

        // Buscar coordenadas ficticias
        const coords = planetCoordinates[planetInfo.name];
        let weather: WeatherInfo | null = null;

        if (coords) {
            const weatherRes = await fetch(
                `https://api.open-meteo.com/v1/forecast?latitude=${coords.lat}&longitude=${coords.lon}&current_weather=true`
            );
            const weatherData = await weatherRes.json();
            weather = {
                location: coords.city,
                temperature_celsius: weatherData.current_weather.temperature,
                windspeed_kmh: weatherData.current_weather.windspeed,
                conditions: weatherData.current_weather.weathercode
            };
        };

        // Fusionar datos
        const Item = {
            id: person.id,
            name: person.name,
            gender: person.gender,
            birth_year: person.birth_year,
            homeworld: planetInfo.name,
            createdAt: new Date().toISOString(),
            weather,
            type: "fusion",
        };

        const params = {
            TableName: TABLE,
            Item: Item
        };

        await client.send(new PutCommand(params));

        return {
            statusCode: 200,
            body: JSON.stringify({
                character: {
                    id: person.id,
                    name: person.name,
                    gender: person.gender,
                    birth_year: person.birth_year,
                    homeworld: planetInfo.name,
                },
                weather,
                cache: false
            }),
        };

    } catch (err: any) {
        console.error(err);
        return {
            statusCode: 500,
            body: JSON.stringify({ error: err.message }),
        };
    };
};