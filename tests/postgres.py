"""Run backend tests with a disposable PostgreSQL cluster on a private Unix socket."""
import os
from pathlib import Path
import subprocess
import tempfile
from urllib.parse import quote

BACKEND = Path(__file__).resolve().parents[1] / 'backend'
SEED = """
import pg from 'pg';
import fs from 'node:fs';
const client = new pg.Client({connectionString:process.env.TEST_URL});
await client.connect();
for (const name of ['schema','schema','seed']) {
  await client.query(fs.readFileSync('../database/'+name+'.sql','utf8'));
}
console.log(process.env.SUITE, 'schema x2, seed x1 OK');
await client.end();
"""


def main():
    # PostgreSQL clients never use a pre-existing URL. initdb creates a private directory.
    env = {key:value for key,value in os.environ.items() if not key.startswith('PG')}
    env.update(NODE_ENV='test', DATABASE_URL='', AI_API_URL='', AI_API_KEY='')
    with tempfile.TemporaryDirectory(dir='/tmp') as root:
        def run(*cmd):
            subprocess.run(cmd, check=True, cwd=BACKEND, env=env)

        run('initdb', '--version')
        run('initdb', '-D', root, '-U', 'mooz', '--auth-local=trust', '--auth-host=reject',
            '--locale=C', '-E', 'UTF8')
        ctl = ['pg_ctl', '-D', root, '-w']
        run(*ctl, '-l', root + '/test.log', '-o', f"-h '' -k {root} -p 55439", 'start')
        try:
            url = 'postgres://mooz@localhost:55439/{}?host=' + quote(root, safe='')
            for suite in ['commerce', 'support_chat', 'integrity']:
                env['TEST_URL'] = url.format('postgres')
                env['SUITE'] = suite
                run('node', '--input-type=module', '-e', """
                    import pg from 'pg';
                    const c=new pg.Client({connectionString:process.env.TEST_URL});
                    await c.connect();
                    await c.query('CREATE DATABASE '+process.env.SUITE);
                    await c.end();
                """)
                env['TEST_URL'] = url.format(suite)
                env[suite.upper() + '_TEST_DATABASE_URL'] = env['TEST_URL']
                run('node', '--input-type=module', '-e', SEED)
            run('npm', 'test')
        finally:
            run(*ctl, '-m', 'fast', 'stop')


if __name__ == '__main__':
    main()
