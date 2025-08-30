import { APIGatewayProxyEvent } from "aws-lambda";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, QueryCommand, ScanCommand } from "@aws-sdk/lib-dynamodb";

const TABLE = process.env.TABLE || "";
const client = DynamoDBDocumentClient.from(new DynamoDBClient({}));

export const handler = async (event: APIGatewayProxyEvent) => {
    try {
        const limit = Number(event.queryStringParameters?.limit) || 5;
        const lastKey = event.queryStringParameters?.lastKey
            ? JSON.parse(decodeURIComponent(event.queryStringParameters.lastKey))
            : undefined;

        // Mi Tabla
        const command = new ScanCommand({
            TableName: TABLE,
            Limit: limit,
            ExclusiveStartKey: lastKey,
        });

        const response = await client.send(command);

        // Ordenen manual
        const items = response.Items?.sort(
            (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
        );

        return {
            statusCode: 200,
            body: JSON.stringify({
                items,
                lastKey: response.LastEvaluatedKey
                    ? encodeURIComponent(JSON.stringify(response.LastEvaluatedKey))
                    : null,
            }),
        };
    } catch (err: any) {
        console.error(err);
        return {
            statusCode: 500,
            body: JSON.stringify({ error: err.message }),
        };
    }
};
