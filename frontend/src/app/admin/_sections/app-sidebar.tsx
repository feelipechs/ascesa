'use client'

import {
  LayoutDashboard,
  CalendarCheck,
  UserPlus,
  Users,
  Receipt,
  Settings,
  PawPrint,
  CircleHelp,
  ClipboardList,
} from 'lucide-react'

import { NavMain } from './nav-main'
import { NavUser } from './nav-user'
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from '@/components/ui/sidebar'
import Link from 'next/link'

const navMain = [
  { title: 'Dashboard', url: '/admin', icon: LayoutDashboard },
  { title: 'Projetos', url: '/admin/projects', icon: CalendarCheck },
  { title: 'Voluntários', url: '/admin/volunteers', icon: UserPlus },
  { title: 'Relatórios', url: '/admin/reports', icon: ClipboardList },
  { title: 'Usuários', url: '/admin/users', icon: Users },
  { title: 'Notas Fiscais', url: '/admin/fiscal-notes', icon: Receipt },
  { title: 'Configurações', url: '/admin/settings', icon: Settings },
  { title: 'Ajuda', url: '/admin/help', icon: CircleHelp },
]

type AppSidebarProps = {
  user?: { name: string; email: string; role: string }
} & React.ComponentProps<typeof Sidebar>

const adminOnlyUrls = ['/admin/users', '/admin/fiscal-notes']

export function AppSidebar({ user, ...props }: AppSidebarProps) {
  const role = user?.role ?? 'STAFF'
  const filteredItems =
    role === 'ADMIN' ? navMain : navMain.filter((item) => !adminOnlyUrls.includes(item.url))

  return (
    <Sidebar collapsible="offcanvas" {...props}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton asChild className="data-[slot=sidebar-menu-button]:p-1.5!">
              <Link href="/">
                <PawPrint className="size-5!" />
                <span className="text-base font-semibold">Ascesa</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <NavMain items={filteredItems} />
      </SidebarContent>
      <SidebarFooter>
        <NavUser user={user ?? { name: 'Admin', email: '' }} />
      </SidebarFooter>
    </Sidebar>
  )
}
