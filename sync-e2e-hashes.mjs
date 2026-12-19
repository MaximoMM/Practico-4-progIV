import bcrypt from 'bcryptjs';
import { execSync } from 'child_process';
const hCliente = await bcrypt.hash('cliente', 10);
const hBarista = await bcrypt.hash('cafe123', 10);
const sql = `UPDATE usuarios SET password = '${hCliente}' WHERE username = 'cliente'; UPDATE usuarios SET password = '${hBarista}' WHERE username = 'barista';`;
execSync(`docker exec -i origen_db_e2e psql -U postgres -d origen -v ON_ERROR_STOP=1 -c "${sql}"`, { stdio: 'inherit' });