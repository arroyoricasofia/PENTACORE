import { defineConfig } from 'vitepress'

// https://vitepress.dev/reference/site-config

const Start = [
  { text: 'Overview', link: '/files/start-here/overview' },
  { text: 'Installation', link: '/files/start-here/installation' },
  { text: 'Project Structure', link: '/files/start-here/project-structure' },
  { text: 'Run Projects', link: '/files/start-here/run-projects' },
]

const Applications = [
  { text: 'Store', link: '/files/applications/store' },
  { text: 'Portal', link: '/files/applications/portal' },
  { text: 'Model', link: '/files/applications/model' },
  { text: 'System', link: '/files/applications/system' },
  { text: 'Internal', link: '/files/applications/internal' },
  { text: 'API', link: '/files/applications/api' },
  { text: 'Packages', link: '/files/applications/packages' },
  { text: 'Tests', link: '/files/applications/tests' },
]

const Guides = [
  { text: 'Development Flow', link: '/files/guides/development-flow.md' },
]

const Testing = [

]

export default defineConfig({
  title: "Pentacore System",
  description: "Technical and non-technical breakdown of the features and functionalities of the Pentacore software system. For employees and developers",
  head: [
      ['link', { rel: 'icon', href: 'public/favicon.ico' }]
  ],
  themeConfig: {
    logo: '/logo.svg',
    // https://vitepress.dev/reference/default-theme-config
    nav: [
      { text: 'Home', link: '/' },
      {
        text: 'Start',
        items:  Start
      },
      {
        text: 'Guides',
        items:  Guides
      },
      {
        text: 'Applications',
        items:  Applications
      },
    ],
    search: {
      provider: 'local',
      options: {
        detailedView: true
      }
    },
    sidebar: [
      {
        text: 'Start',
        collapsed: false,
        items: Start,
      },
      {
        text: 'Applications',
        collapsed: true,
        items: Applications,
      },
      {
        text: 'Guides',
        collapsed: true,
        items: Guides,
      },
      {
        text: 'Testing',
        collapsed: true,
        items: Testing,
      },
    ],


    socialLinks: [
      { icon: 'github', link: 'https://github.com/Marcus401/Pentacore' }
    ]
  }
})
