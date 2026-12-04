function loadAuthConfig(env = process.env) {
    const secret = env.JWT_SECRET;
    if (typeof secret !== 'string' || secret.trim() !== secret ||
        Buffer.byteLength(secret, 'utf8') < 32 || !secret.trim()) {
        throw new Error('JWT_SECRET deve conter pelo menos 32 bytes, sem espaços exteriores. Gere um segredo aleatório.');
    }

    // Bare numbers represent seconds; explicit s/m/h/d suffixes are also accepted.
    const duration = env.JWT_EXPIRES_IN === undefined ? '15m' : env.JWT_EXPIRES_IN;
    const match = typeof duration === 'string' && /^([1-9]\d*)([smhd]?)$/.exec(duration);
    const multiplier = { '': 1, s: 1, m: 60, h: 3600, d: 86400 };
    const expiresIn = match && match[0] === duration ? Number(match[1]) * multiplier[match[2]] : NaN;
    if (!Number.isSafeInteger(expiresIn * 1000) || expiresIn <= 0) {
        throw new Error('JWT_EXPIRES_IN deve ser uma duração positiva em segundos ou com sufixo s, m, h ou d.');
    }

    return Object.freeze({
        secret,
        expiresIn,
        algorithm: 'HS256',
        issuer: 'sipias-api',
        audience: 'sipias'
    });
}

module.exports = { loadAuthConfig };
