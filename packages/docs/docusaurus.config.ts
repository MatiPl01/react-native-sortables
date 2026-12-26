import type * as Preset from '@docusaurus/preset-classic';
import type { Config } from '@docusaurus/types';
import { themes as prismThemes } from 'prism-react-renderer';
import webpack from 'webpack';

if (process.env.VERCEL_ENV === 'production') {
  throw new Error('Production documentation must be built from the v1 branch.');
}

const RESOLVED = {
  ghModuleWeb: require.resolve(
    'react-native-gesture-handler/lib/module/RNGestureHandlerModule.web.js'
  ),
  processBrowser: require.resolve('process/browser')
};

const config: Config = {
  // For GitHub pages deployment, it is often '/<projectName>/'
  baseUrl: '/',
  favicon: 'img/favicon.ico',
  // may want to replace "en" with "zh-Hans".
  i18n: {
    defaultLocale: 'en',
    locales: ['en']
  },

  onBrokenLinks: 'throw',

  // GitHub pages deployment config.
  // If you aren't using GitHub pages, you don't need these.
  organizationName: 'MatiPl01', // Usually your GitHub org/user name.
  plugins: [
    function webpackPlugin() {
      return {
        configureWebpack() {
          return {
            infrastructureLogging: {
              level: 'error'
            },
            mergeStrategy: {
              'resolve.extensions': 'prepend'
            },
            module: {
              rules: [
                {
                  include: [
                    /node_modules[\\/]react-native-reanimated/,
                    /node_modules[\\/]react-native-worklets/,
                    /node_modules[\\/]react-native-gesture-handler/,
                    /node_modules[\\/]react-native-sortables/
                  ],
                  resolve: { fullySpecified: false },
                  test: /\.(js|jsx|ts|tsx)$/,
                  use: 'babel-loader'
                }
              ]
            },
            plugins: [
              new webpack.ProvidePlugin({
                process: RESOLVED.processBrowser
              }),
              new webpack.DefinePlugin({
                __DEV__: 'false'
              })
            ],
            resolve: {
              alias: {
                'react-native$': 'react-native-web',
                'react-native-gesture-handler/lib/module/specs/NativeRNGestureHandlerModule$':
                  RESOLVED.ghModuleWeb
              },
              extensions: ['.web.js', '...']
            }
          };
        },
        name: 'react-native-web-plugin'
      };
    }
  ],
  presets: [
    [
      'classic',
      {
        blog: {
          editUrl:
            'https://github.com/MatiPl01/react-native-sortables/edit/v1/packages/docs/',
          feedOptions: {
            type: ['rss', 'atom'],
            xslt: true
          },
          onInlineAuthors: 'warn',
          // Useful options to enforce blogging best practices
          onInlineTags: 'warn',
          onUntruncatedBlogPosts: 'warn',
          showReadingTime: true
        },
        docs: {
          editUrl: ({ docPath, version }) => {
            const branch = version === 'current' ? 'main' : 'v1';
            return `https://github.com/MatiPl01/react-native-sortables/edit/${branch}/packages/docs/docs/${docPath}`;
          },
          lastVersion: '1.x',
          routeBasePath: '/',
          sidebarPath: './sidebars.ts',
          versions: { current: { label: '2.x', noIndex: true, path: 'next' } }
        },
        theme: {
          customCss: './src/css/custom.css'
        }
      } satisfies Preset.Options
    ]
  ],

  projectName: 'react-native-sortables', // Usually your repo name.
  tagline: 'React Native Sortables',

  // Even if you don't use internationalization, you can use this field to set
  // useful metadata like html lang. For example, if your site is Chinese, you
  themeConfig: {
    algolia: {
      apiKey: '8a07143e93904e0bcdc9e2286393b107',
      appId: 'I4ZZR4R13B',
      indexName: 'react-native-sortables-vercel'
    },
    footer: {
      copyright: `Copyright © ${new Date().getFullYear()} | React Native Sortables by MatiPl01`,
      links: [],
      style: 'dark'
    },
    // Replace with your project's social card
    image: 'img/docusaurus-social-card.jpg', // TODO - change image
    navbar: {
      items: [
        {
          label: 'Docs',
          position: 'left',
          sidebarId: 'tutorialSidebar',
          type: 'docSidebar'
        },
        { position: 'left', type: 'docsVersionDropdown' },
        {
          href: 'https://github.com/MatiPl01/react-native-sortables',
          label: 'GitHub',
          position: 'right'
        }
      ],
      logo: {
        alt: 'React Native Sortables Logo',
        src: 'img/logo.svg'
      },
      title: 'Sortables'
    },
    prism: {
      darkTheme: prismThemes.vsDark,
      theme: prismThemes.github
    }
  } satisfies Preset.ThemeConfig,

  title: 'Sortables',
  url: 'https://react-native-sortables-docs.vercel.app'
};

export default config;
