import { APIGatewayProxyEvent } from "aws-lambda";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, PutCommand } from "@aws-sdk/lib-dynamodb";
import { v4 as uuidv4 } from "uuid";

const TABLE = process.env.TABLE || "";
const client = DynamoDBDocumentClient.from(new DynamoDBClient({}));

export const handler = async (event: APIGatewayProxyEvent) => {
  try {
    if (!event.body) {
      return {
        statusCode: 400,
        body: JSON.stringify({ error: "Missing request body" }),
      };
    }

    const body = JSON.parse(event.body);

    if (!body.name) {
      return {
        statusCode: 400,
        body: JSON.stringify({ error: "Field 'name' is required" }),
      };
    }

    const item = {
      id: uuidv4(),
      ...body,
      createdAt: new Date().toISOString(),
      type: "custom",
    };

    const params = {
      TableName: TABLE,
      Item: item,
    };

    await client.send(new PutCommand(params));

    return {
      statusCode: 201,
      body: JSON.stringify({
        message: "Item stored successfully",
        item,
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
