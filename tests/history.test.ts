import { handler } from "../services/history";
import { DynamoDBDocumentClient, ScanCommand } from "@aws-sdk/lib-dynamodb";

jest.mock("@aws-sdk/lib-dynamodb", () => ({
  DynamoDBDocumentClient: { from: jest.fn() },
  ScanCommand: jest.fn()
}));

describe("History Lambda", () => {
  const mockSend = jest.fn();
  beforeAll(() => {
    (DynamoDBDocumentClient.from as jest.Mock).mockReturnValue({ send: mockSend });
  });

  it("retorna items ordenados", async () => {
    mockSend.mockResolvedValueOnce({
      Items: [
        { id: "2", createdAt: "2025-08-28T10:00:00Z" },
        { id: "1", createdAt: "2025-08-28T09:00:00Z" }
      ]
    });

    const event: any = {};
    const response = await handler(event);
    const body = JSON.parse(response.body);
    expect(body.items[0].id).toBe("1"); // ordenado cronológicamente
  });
});
