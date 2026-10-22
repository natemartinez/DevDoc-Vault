import oneDark from 'react-syntax-highlighter/dist/esm/styles/prism/one-dark';
import vscDarkPlus from 'react-syntax-highlighter/dist/esm/styles/prism/vsc-dark-plus';
import nightOwl from 'react-syntax-highlighter/dist/esm/styles/prism/night-owl';
import dracula from 'react-syntax-highlighter/dist/esm/styles/prism/dracula';
import oneLight from 'react-syntax-highlighter/dist/esm/styles/prism/one-light';
import solarizedlight from 'react-syntax-highlighter/dist/esm/styles/prism/solarizedlight';

export interface CodeThemeDefinition {
  id: string;
  label: string;
  style: Record<string, any>;
  surface: string;
  lineNumberColor: string;
  isDark: boolean;
}

export const CODE_THEMES: CodeThemeDefinition[] = [
  {
    id: 'one-dark',
    label: 'One Dark',
    style: oneDark,
    surface: '#282c34',
    lineNumberColor: '#636d83',
    isDark: true,
  },
  {
    id: 'vsc-dark-plus',
    label: 'VS Code Dark+',
    style: vscDarkPlus,
    surface: '#1e1e1e',
    lineNumberColor: '#858585',
    isDark: true,
  },
  {
    id: 'night-owl',
    label: 'Night Owl',
    style: nightOwl,
    surface: '#011627',
    lineNumberColor: '#637777',
    isDark: true,
  },
  {
    id: 'dracula',
    label: 'Dracula',
    style: dracula,
    surface: '#282a36',
    lineNumberColor: '#6272a4',
    isDark: true,
  },
  {
    id: 'one-light',
    label: 'One Light',
    style: oneLight,
    surface: '#fafafa',
    lineNumberColor: '#9ca3af',
    isDark: false,
  },
  {
    id: 'solarized-light',
    label: 'Solarized Light',
    style: solarizedlight,
    surface: '#fdf6e3',
    lineNumberColor: '#93a1a1',
    isDark: false,
  },
];

export const DEFAULT_CODE_THEME = 'one-dark';

export function getCodeTheme(themeId?: string): CodeThemeDefinition {
  return (
    CODE_THEMES.find((theme) => theme.id === themeId) ||
    CODE_THEMES.find((theme) => theme.id === DEFAULT_CODE_THEME)!
  );
}
