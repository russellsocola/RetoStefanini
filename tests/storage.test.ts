import { handler } from "../services/storage";
import { DynamoDBDocumentClient, PutCommand } from "@aws-sdk/lib-dynamodb";

jest.mock("@aws-sdk/lib-dynamodb", () => ({
  DynamoDBDocumentClient: { from: jest.fn() },
  PutCommand: jest.fn()
}));

describe("Storage Lambda", () => {
  const mockSend = jest.fn();
  beforeAll(() => {
    (DynamoDBDocumentClient.from as jest.Mock).mockReturnValue({ send: mockSend });
  });

  it("retorna error si no hay body", async () => {
    const response = await handler({} as any);
    expect(response.statusCode).toBe(400);
  });

  it("almacena un item válido", async () => {
    mockSend.mockResolvedValueOnce({});
    const event: any = { body: JSON.stringify({ name: "Custom item" }) };
    const response = await handler(event);
    expect(response.statusCode).toBe(201);
    const body = JSON.parse(response.body);
    expect(body.item.name).toBe("Custom item");
  });
});
