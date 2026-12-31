export async function extractOfficeText(
  _path: string,
  _extension: string,
): Promise<{ readonly text: string; readonly truncated: boolean }> {
  throw new Error("Unsupported document type");
}
