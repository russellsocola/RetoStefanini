# Reto Stefanini - Proyecto Serverless

Este proyecto implementa un backend serverless en AWS con lambdas que:
- Fusionan datos de la API pública de Star Wars con información meteorológica.
- Permiten almacenar información personalizada.
- Exponen un historial paginado de las respuestas fusionadas.
- Implementan un mecanismo de caché con DynamoDB.

---

## Requisitos previos

- Tener instalado **Node.js** (>= 18).
- Instalar el **Serverless Framework** globalmente:
  ```bash
  npm install -g serverless