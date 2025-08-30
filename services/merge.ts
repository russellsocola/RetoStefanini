import { APIGatewayProxyEvent } from "aws-lambda";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, PutCommand } from "@aws-sdk/lib-dynamodb";
import { planetCoordinates } from "../resources/planetCoordinates"
import { PersonInfo } from "../interface/PersonInfo";
import { WeatherInfo } from "../interface/WeatherInfo";
import { PlanetInfo } from "../interface/PlanetsInfo";

const TABLE = process.env.TABLE || "";
const client = DynamoDBDocumentClient.from(new DynamoDBClient({}));

export const handler = async (event: APIGatewayProxyEvent) => {
    try {
        const name = event?.pathParameters?.name;
        if (!name) {
            return {
                statusCode: 400,
                body: JSON.stringify({ error: "Missing query param 'name'" }),
            };
        }

        // Obtener personaje de SWAPI
        const personRes = await fetch(`https://swapi.online/api/people?search=${name}`);
        if (!personRes.ok) {
            throw new Error(`Error fetching person with id ${name}`);
        }
        const personJson = await personRes.json();
        const person: PersonInfo | undefined = personJson.results?.[0];

        if (!person) {
            return {
                statusCode: 404,
                body: JSON.stringify({ error: `No character found with name ${name}` }),
            };
        }


        // Obtener planeta
        const requestPlanet = await fetch(`https://swapi.online/api/planets?id=${person?.homeworld}`);
        if (!requestPlanet.ok) {
            throw new Error(`Error fetching planet with id ${person?.homeworld}`)
        }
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
            }),
        };

    } catch (err: any) {
        console.error(err);
        return {
            statusCode: 500,
            body: JSON.stringify({ error: err.message }),
        };
    }
}