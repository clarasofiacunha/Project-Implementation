const MAX_ATTEMPTS = 10;
const WINDOW_MS = 15 * 60 * 1000;

function createLoginRateLimit({ now = Date.now, maxAttempts = MAX_ATTEMPTS, windowMs = WINDOW_MS } = {}) {
    const attempts = new Map();
    let nextSweep = now() + windowMs;

    return (req, res, next) => {
        const time = now();
        if (time >= nextSweep) {
            for (const [ip, entry] of attempts) {
                if (entry.expiresAt <= time) attempts.delete(ip);
            }
            nextSweep = time + windowMs;
        }

        // Express uses the socket address unless trusted proxies are explicitly configured.
        const ip = req.ip;
        let entry = attempts.get(ip);
        if (!entry || entry.expiresAt <= time) {
            entry = { count: 0, expiresAt: time + windowMs };
            attempts.set(ip, entry);
        }
        if (entry.count >= maxAttempts) {
            res.set('Retry-After', String(Math.ceil((entry.expiresAt - time) / 1000)));
            return res.status(429).json({ error: {
                code: 'TOO_MANY_ATTEMPTS', message: 'Demasiadas tentativas. Tenta novamente mais tarde.'
            } });
        }
        entry.count++;
        next();
    };
}

module.exports = { createLoginRateLimit };
