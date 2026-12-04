// Exige a base de testes, mesmo quando TEST_DATABASE_URL não está definida.
process.env.REQUIRE_TEST_DATABASE = '1';
require('../test/auth-sessions.test');
require('../test/login.test');
require('../test/authenticate.test');
require('../test/logout.test');
require('../test/login-rate-limit.test');
