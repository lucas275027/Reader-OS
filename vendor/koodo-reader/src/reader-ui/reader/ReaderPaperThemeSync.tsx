import React from 'react';
import { ConfigService } from '../../assets/lib/kookit-extra-browser.min';
import { readReaderContentThemeMode } from '../../utils/reader/readerCenterThemeFollow';
import { syncFollowPaperTheme, READER_PAPER_THEMES } from '../adapters/paperThemeCommands';
import { useAppearance } from '../theme/AppearanceProvider';
import { Button, Message } from '../primitives/Controls';
import css from './ReaderChrome.module.css';
/** Keeps paper in sync with independent app appearance and migrates legacy manual colors. */
export function ReaderPaperThemeSync(props: {
  bookKey: string;
  onBackground: (value: string) => void;
  onRender: () => unknown;
}) {
  const {
      mode
    } = useAppearance(),
    [revision, retry] = React.useReducer(n => n + 1, 0),
    [error, setError] = React.useState(''),
    latest = React.useRef(props);
  latest.current = props;
  React.useEffect(() => {
    let disposed = false;
    void (async () => {
      try {
        const colors = syncFollowPaperTheme(ConfigService, {
          mode: readReaderContentThemeMode(),
          appearance: mode,
          presets: READER_PAPER_THEMES
        });
        if (colors) {
          latest.current.onBackground(colors.backgroundColor);
          await latest.current.onRender();
        }
        if (!disposed) setError('');
      } catch (reason) {
        if (!disposed) setError(reason instanceof Error ? reason.message : '纸张主题应用失败，请重试');
      }
    })();
    return () => {
      disposed = true;
    };
  }, [mode, props.bookKey, revision]);
  return error ? <div className={css.navigationError}><Message error>{error}</Message><Button onClick={retry}>重新应用纸张主题</Button></div> : null;
}
