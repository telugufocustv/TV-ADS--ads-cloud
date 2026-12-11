# TV AD MANAGER PRO 2.0

A self-hostable digital signage platform inspired by common cloud signage workflows.

## Local Windows setup
1. Install Node.js LTS.
2. Open this folder in VS Code.
3. Terminal: `npm install`
4. Start: `npm run dev`
5. Admin: http://localhost:5173
6. Default password: `admin123`
7. Player: http://localhost:5173/player.html

## LAN/mobile
Run `ipconfig` on the PC and use its IPv4 address:
`http://192.168.x.x:5173`
Player:
`http://192.168.x.x:5173/player.html`

## Internet deployment
Deploy the Node server to a VPS or Node hosting service. For production set:
- ADMIN_PASSWORD
- JWT_SECRET
- PORT

For a real commercial deployment, use persistent storage and HTTPS. The included local JSON + uploads storage is intended for a single-server installation and prototype/small deployment.

## Core features
Admin dashboard, areas, screens, player pairing, ads, playlists, schedules, online heartbeat, reports, backup and responsive mobile UI.
