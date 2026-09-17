import fs from 'fs';
import path from 'path';

const adminDir = 'd:\\next\\apps\\mini-app-admin';
console.log("Files in mini-app-admin:", fs.readdirSync(adminDir));

const gitConfigPath = path.join(adminDir, '.git', 'config');
if (fs.existsSync(gitConfigPath)) {
    console.log("\n.git/config of mini-app-admin:\n", fs.readFileSync(gitConfigPath, 'utf8'));
} else {
    console.log("\nNo .git folder in mini-app-admin");
}
