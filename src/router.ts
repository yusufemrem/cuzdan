import { createRouter, createWebHashHistory } from 'vue-router'
import HomeView from './views/HomeView.vue'
import EntryView from './views/EntryView.vue'

/** Hash geçmişi: PWA/çevrimdışı ve statik barındırmada sunucu ayarı gerektirmez. */
export const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/', component: HomeView },
    // Ekleme ekranı ana pakette: + butonuna basınca anında açılsın
    { path: '/ekle', component: EntryView, meta: { fullscreen: true } },
    { path: '/islem/:id', component: EntryView, meta: { fullscreen: true } },
    { path: '/islemler', component: () => import('./views/TransactionsView.vue') },
    { path: '/analiz', component: () => import('./views/AnalysisView.vue') },
    { path: '/hedefler', component: () => import('./views/GoalsView.vue') },
    { path: '/hedefler/:id', component: () => import('./views/GoalDetailView.vue') },
    { path: '/ayarlar', component: () => import('./views/SettingsView.vue') },
    { path: '/ayarlar/butce', component: () => import('./views/BudgetView.vue') },
    { path: '/ayarlar/kategoriler', component: () => import('./views/CategoriesView.vue') },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
  scrollBehavior: (_to, _from, saved) => saved ?? { top: 0 },
})
