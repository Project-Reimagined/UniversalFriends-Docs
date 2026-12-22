import { defineConfig } from 'vitepress'
import { withSidebar } from 'vitepress-sidebar'

export default defineConfig(
  withSidebar(
    {
      title: 'UniversalFriends',
      description: 'Documentation for UniversalFriends',
      base: '/UniversalFriends-Docs/',
      themeConfig: {
        search: {
          provider: 'local'
        }
      }
    },
    {
      documentRootPath: '/docs',
      useTitleFromFileHeading: true,
      useFolderTitleFromIndexFile: true
    }
  )
)
