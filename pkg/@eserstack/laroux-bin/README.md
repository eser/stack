# 🛰️ [laroux](./)

## Preview a directory

Run `npx eser laroux dev` in a folder and open <http://127.0.0.1:8000/>.
Each directory serves its own `index.html` if present. Otherwise, you see a
file listing. You can also point the command at another folder.

```bash
npx eser laroux dev ./public --port 8080 --open
```

The [Go file server](../../ajan/staticfx/README.md) needs no project files,
React or OpenTelemetry. It skips dotfiles, symbolic links and `node_modules`.
The first run may download the Eser binary.

## Switch between files and an app

The CLI starts the Laroux development server when it finds
`laroux.config.ts` or a `src/app/routes` directory in the selected folder.
It switches back to static files when both are gone. The port stays the
same. Install the app dependencies before switching to Laroux.

Use `--static` to preview files without running project code, especially in
an unfamiliar folder. Use `--no-hmr` to keep the initial mode and turn off
browser reload.

## Create an app

Run `npx eser laroux init my-app` to create a [laroux.js](../laroux-server/README.md)
project. To use the CLI in an existing app, install the package and React.

```bash
npm install eser react react-dom
```

The app's scripts call the bin:

```json
{
  "scripts": {
    "dev": "eser laroux dev",
    "build": "eser laroux build",
    "serve": "eser laroux serve"
  }
}
```

## 🔗 Links

- [eser/laroux/server](../laroux-server/README.md): the commands, the dev
  server and the production server
- [eser/laroux](../laroux/README.md): what app code imports
- [eser/stack on GitHub](https://github.com/eser/stack)
