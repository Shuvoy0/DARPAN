import { useQuery } from '@tanstack/react-query'
import { api } from '../services/api'

export const useMe = () => useQuery({ queryKey: ['me'], queryFn: api.auth.me, retry: false, staleTime: 60_000 })
export const useCases = () => useQuery({ queryKey: ['cases'], queryFn: () => api.cases.list() })
export const useObservations = () => useQuery({ queryKey: ['observations'], queryFn: api.observations.all })
