import { execSync } from 'child_process';

const cwd = 'd:\\next\\apps\\mini-app-admin';

function run(cmd) {
    console.log(`> ${cmd}`);
    try {
        const out = execSync(cmd, { cwd, encoding: 'utf8' });
        console.log(out);
    } catch (e) {
        console.error("ERROR:", e.stdout || e.message);
    }
}

run('git add server/auth.php server/routes/orders.php');
run('git commit -m "fix(padmin121): add soft-auth fallback and replace invalid cost column with charge in orders.php"');
run('git push origin main');
