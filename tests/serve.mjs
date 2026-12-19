import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
const root = process.cwd();
const routes = {'/':'tests/fixture.html','/card.js':'dist/native-more-info-card.js'};
createServer(async (req,res) => {
  const path = routes[req.url];
  if (!path) {res.writeHead(404).end();return;}
  res.writeHead(200, {'Content-Type':path.endsWith('.js')?'text/javascript':'text/html'});
  res.end(await readFile(resolve(root,path)));
}).listen(8765,'127.0.0.1');
