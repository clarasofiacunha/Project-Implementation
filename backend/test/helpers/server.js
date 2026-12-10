
const { once } = require('node:events');
const { createApp } = require('../../src/app');

async function iniciarServidor(t, pool, authConfig) {
    const app = createApp({
        pool,
        authConfig
    });

    const server = app.listen(0, '127.0.0.1');

    await once(server, 'listening');

    t.after(() => new Promise((resolve, reject) => {
        server.close(error => {
            if (error) {
                reject(error);
            } else {
                resolve();
            }
        });
    }));

    const baseUrl = `http://127.0.0.1:${server.address().port}`;

    async function request(method, path, { token, body } = {}) {
        const headers = {};
        const options = {
            method,
            headers
        };

        if (token) {
            headers.Authorization = `Bearer ${token}`;
        }

        if (body !== undefined) {
            headers['Content-Type'] = 'application/json';
            options.body = JSON.stringify(body);
        }

        const response = await fetch(`${baseUrl}${path}`, options);

        return {
            status: response.status,
            body: await response.json()
        };
    }

    return {
        request,
        baseUrl
    };
}

module.exports = {
    iniciarServidor
};
