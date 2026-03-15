export async function checkOrigin(origin: string) {
  const permissions = await chrome.permissions.getAll();
  const allowed = permissions.origins!.some((or) => or === origin);
  return allowed;
}

export async function getAllOrigins() {
  const permissions = await chrome.permissions.getAll();
  return permissions.origins!;
}

export function onAddedOrigins(cb: (origins: string[]) => void) {
  chrome.permissions.onAdded.addListener(function (permissions) {
    cb(permissions.origins!);
  });
}

export async function remove(origins: string[]) {
  await chrome.permissions.remove({ origins: origins });
}

export async function request(origins: string[]) {
  const granted = await chrome.permissions.request({ origins: origins });
  if (!granted) throw new Error("Not granted");
}
