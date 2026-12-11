require('dotenv').config();
const express = require('express');
const sql = require('mssql');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());

// Database configuration (use environment variables for security)
const dbConfig = {
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    server: process.env.DB_SERVER, // e.g., 'localhost' or '192.168.1.10'
    database: process.env.DB_NAME,
    port: 1433, // Default SQL Server port
    options: {
        encrypt: true, // Use true for Azure, false for local dev
        trustServerCertificate: true // Use true for local self-signed certificates[reference:5]
    }
};

// Connect to the database
sql.connect(dbConfig)
    .then(() => console.log('Connected to SQL Server'))
    .catch(err => console.error('Database connection failed:', err));

// API Endpoint to get all products
app.get('/api/products', async (req, res) => {
    try {
        const result = await sql.query`SELECT * FROM products`; // Use parameterized queries to prevent SQL injection[reference:6]
        res.json(result.recordset);
    } catch (err) {
        res.status(500).send(err.message);
    }
});

// API Endpoint to save a sale
app.post('/api/sales', async (req, res) => {
    // Logic to save sale to database goes here
    res.json({ message: 'Sale saved' });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));