import { handler } from "../services/merge";
import { DynamoDBDocumentClient, QueryCommand, PutCommand } from "@aws-sdk/lib-dynamodb";

// Mock AWS SDK
jest.mock("@aws-sdk/lib-dynamodb", () => ({
  DynamoDBDocumentClient: { from: jest.fn() },
  QueryCommand: jest.fn(),
  PutCommand: jest.fn()
}));

// Mock fetch global
global.fetch = jest.fn();

describe("Fusion Lambda", () => {
  const mockSend = jest.fn();
  beforeAll(() => {
    (DynamoDBDocumentClient.from as jest.Mock).mockReturnValue({ send: mockSend });
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("debe retornar error 400 si falta name", async () => {
    const event: any = { pathParameters: {} };
    const response = await handler(event);
    expect(response.statusCode).toBe(400);
    expect(JSON.parse(response.body).error).toMatch(/Se necesita el parametro/);
  });

  it("debe retornar desde caché si es válido", async () => {
    mockSend.mockResolvedValueOnce({
      Items: [{
        id: "1", name: "Luke Skywalker", gender: "male", birth_year: "19BBY",
        homeworld: "Tatooine", weather: { location: "Lima", temperature_celsius: 20 },
        createdAt: new Date().toISOString()
      }]
    });

    const event: any = { pathParameters: { name: "Luke" } };
    const response = await handler(event);
    expect(response.statusCode).toBe(200);
    const body = JSON.parse(response.body);
    expect(body.cache).toBe(true);
  });

  it("debe consultar APIs si no hay caché", async () => {
    // Sin items
    mockSend.mockResolvedValueOnce({ Items: [] });

    // Mock swapi response
    (fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      json: async () => ({ results: [{ id: "1", name: "Luke Skywalker", gender: "male", birth_year: "19BBY", homeworld: "1" }] })
    });

    // Mock planet response
    (fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      json: async () => ({ result: { name: "Tatooine" } })
    });

    // Mock weather
    (fetch as jest.Mock).mockResolvedValueOnce({
      json: async () => ({ current_weather: { temperature: 25, windspeed: 5, weathercode: 2 } })
    });

    // Mock PutCommand
    mockSend.mockResolvedValueOnce({});

    const event: any = { pathParameters: { name: "Luke" } };
    const response = await handler(event);
    const body = JSON.parse(response.body);
    expect(body.cache).toBe(false);
    expect(body.character.name).toBe("Luke Skywalker");
  });
});
