Clothing Brand Backend API

A robust RESTful API built with Node.js, Express, and MongoDB for a clothing brand e-commerce application.

🛠 Tech Stack

Runtime: Node.js

Framework: Express.js

Database: MongoDB (via Mongoose)

Authentication: JSON Web Tokens (JWT) & BcryptJS

Email Service: Nodemailer (SMTP/Gmail)

🚀 Getting Started

Prerequisites

Node.js (v14+)

MongoDB (Local or Atlas URI)

1. Installation

Navigate to the backend folder and install dependencies:

cd backend
npm install


2. Environment Configuration

Create a .env file in the backend/ root directory:

PORT=5000
MONGO_URI=mongodb://localhost:27017/clothingbrand
JWT_SECRET=your_super_secret_key_here

# Email Settings (Required for Order Confirmation)
# For Gmail, generate an App Password: [https://myaccount.google.com/apppasswords](https://myaccount.google.com/apppasswords)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-16-char-app-password


3. Database Seeding

Populate your database with real clothing data from the Fake Store API:

# Run this command from the backend folder
npm run seed


Note: This script clears existing products and adds new ones. It filters out "electronics" and "jewelery" to focus on clothing.

4. Running the Server

# Development mode (uses nodemon)
npm run dev

# Production mode
npm start


Server runs on http://localhost:5000 by default.

📡 API Endpoints

Authentication

POST /api/auth/register - Create a new account

POST /api/auth/login - Login and receive JWT

Products

GET /api/products - Fetch products (supports filtering via query params)

GET /api/products/:id - Get single product details

POST /api/products/seed - (Dev) Trigger database seed via API

Cart (Protected)

GET /api/cart - Get user's cart

POST /api/cart - Add item to cart

POST /api/cart/merge - Merge guest cart (localstorage) with database cart on login

DELETE /api/cart/item/:itemId - Remove item from cart

Orders (Protected)

POST /api/orders/checkout - Convert cart to order and send email

GET /api/orders/my - Get logged-in user's order history