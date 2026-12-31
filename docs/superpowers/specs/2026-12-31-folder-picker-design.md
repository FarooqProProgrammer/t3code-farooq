# "Choose folder" in Add project, in the browser

Status: approved.

## Intent

Pick a project folder with the Windows folder dialog instead of walking the list.
The desktop app had this; this repository now ships only the web app.

## Goals

- A "Choose folder" button in the Add project box opens the Windows folder dialog
  and uses the chosen folder, the same way the desktop button did.
- The button shows only when the browser and the server are the same Windows
  computer.
- The folder list and typing a path stay as they are.

## Non-goals

- macOS and Linux dialogs.
- A dialog for another device (remote, relay, tunnel).

## Constraints

- A browser cannot give a folder's full path, so the server opens the dialog.
- The server itself refuses requests that are not from the same machine,
  including proxied and tunneled ones that arrive over loopback.
- The request needs the orchestration operate permission.
- Cancelling changes nothing. One dialog at a time. It closes after 5 minutes.

## Approaches

1. **Server opens the dialog (chosen).** Full path available; same machine only.
2. Browser folder picker. No full path, so it cannot create a project.
3. Bring back the desktop app. Far larger than the request.
