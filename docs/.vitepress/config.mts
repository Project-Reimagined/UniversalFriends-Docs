import { defineConfig } from 'vitepress'
import { withSidebar } from 'vitepress-sidebar'

export default defineConfig(
  withSidebar(
    {
      title: 'UniversalFriends',
      description: 'Documentation for UniversalFriends',
      base: '/UniversalFriends-Docs/',
      srcExclude: ['public/**'],
      themeConfig: {
        search: {
          provider: 'local'
        }
      }
    },
    {
      documentRootPath: '/docs',
      useTitleFromFileHeading: true,
      useFolderTitleFromIndexFile: true,
      sortMenusByFrontmatterOrder: true,
      excludeByGlobPattern: ['public/']
    }
  )
)
