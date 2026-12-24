type NativeFiles = {
  fs: {
    readdir: (path: string, options: any) => Promise<any[]>;
    stat: (path: string) => Promise<{
      size: number;
      mtimeMs?: number;
    }>;
  };
  path: {
    join: (...parts: string[]) => string;
    basename: (path: string) => string;
  };
  choose: (folder: boolean) => Promise<string | string[] | null>;
  formats: string[];
};
/** Keep selection as metadata; read one book only when the user confirms import. */
export async function selectNativeImportFiles(folder: boolean, driver: NativeFiles): Promise<File[]> {
  const selected = await driver.choose(folder);
  if (!selected || Array.isArray(selected) && !selected.length) return [];
  const paths: string[] = [];
  const visit = async (directory: string) => {
    for (const entry of await driver.fs.readdir(directory, {
      withFileTypes: true
    })) {
      const path = driver.path.join(directory, entry.name);
      if (entry.isDirectory()) await visit(path);else if (entry.isFile() && driver.formats.some(extension => entry.name.toLowerCase().endsWith(extension))) paths.push(path);
    }
  };
  if (folder) await visit(Array.isArray(selected) ? selected[0] : selected);else paths.push(...(Array.isArray(selected) ? selected : [selected]));
  const files: File[] = [];
  for (const path of paths) {
    const stat = await driver.fs.stat(path),
      file = new File([], driver.path.basename(path), {
        lastModified: stat.mtimeMs || Date.now()
      });
    Object.defineProperties(file, {
      size: {
        value: stat.size
      },
      path: {
        value: path
      },
      readerCenterNativePath: {
        value: path
      }
    });
    files.push(file);
  }
  return files;
}
export async function materializeNativeImportFile(file: File, read: (path: string) => Promise<Uint8Array>): Promise<File> {
  const path = (file as any).readerCenterNativePath;
  if (!path) return file;
  const bytes = await read(path),
    content = new File([new Uint8Array(bytes)], file.name, {
      lastModified: file.lastModified
    });
  Object.defineProperty(content, 'path', {
    value: path
  });
  return content;
}
