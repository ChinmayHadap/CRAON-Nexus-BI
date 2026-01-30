
import jwt from 'jsonwebtoken';

const secret = 'craon-nexus-secret-key';
const token = jwt.sign({ id: 1, userId: 1, username: 'admin' }, secret, { expiresIn: '1h' });
console.log(token);
