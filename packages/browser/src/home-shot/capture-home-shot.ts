import { startAppServer } from "../server";
import { launchPlaywrightSession, type BrowserSession } from "../session";

const HOME_VIEWPORT = { name: "thumbnail", width: 1280, height: 800 } as const;

export interface HomeShotOptions {
  readonly workspaceDir: string;
  readonly filePath: string;
  readonly appEnv?: Readonly<Record<string, string>>;
  readonly launchSession?: () => Promise<BrowserSession>;
}

export async function captureHomeShot(options: HomeShotOptions): Promise<void> {
  const { workspaceDir, filePath, appEnv, launchSession = () => launchPlaywrightSession() } = options;
  const server = await startAppServer(workspaceDir, appEnv ? { env: appEnv } : {});
  try {
    const session = await launchSession();
    try {
      const page = await session.openPage(HOME_VIEWPORT);
      const { status, error } = await page.navigate(server.baseUrl);
      if (status === null || status >= 400) throw new Error(`Cannot capture the home page: ${error ?? `HTTP ${status}`}`);
      await page.screenshot(filePath);
    } finally {
      await session.close();
    }
  } finally {
    await server.stop();
  }
}
