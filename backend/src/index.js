const express = require('express');
const cors = require('cors');
require('dotenv').config();

const app = express();

app.use(cors());
app.use(express.json());

// Rota principal
app.get('/', (req, res) => {
    res.json({
        status: 'success',
        message: 'API Node.js funcionando corretamente!'
    });
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
    console.log(`API em http://localhost:${PORT}`);
});