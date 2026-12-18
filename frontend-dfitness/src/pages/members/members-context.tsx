import {
  createContext,
  useContext,
  useMemo,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from 'react'
import { initialMembers } from './mock-data'
import type { Member } from './types'

type MembersContextValue = {
  members: Member[]
  setMembers: Dispatch<SetStateAction<Member[]>>
}

const MembersContext = createContext<MembersContextValue | null>(null)

export function MembersProvider({ children }: { children: ReactNode }) {
  const [members, setMembers] = useState<Member[]>(initialMembers)
  const value = useMemo(() => ({ members, setMembers }), [members])

  return <MembersContext.Provider value={value}>{children}</MembersContext.Provider>
}

export function useMembers() {
  const context = useContext(MembersContext)
  if (!context) {
    throw new Error('useMembers must be used within MembersProvider')
  }
  return context
}
