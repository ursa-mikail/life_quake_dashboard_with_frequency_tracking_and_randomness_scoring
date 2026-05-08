import { useEffect, useRef, useState } from 'react'
import { createWebSocket } from '../api/client'
import type { WSMessage } from '../types'

export function useWebSocket() {
  const [lastMessage, setLastMessage] = useState<WSMessage | null>(null)
  const [connected, setConnected] = useState(false)
  const wsRef = useRef<WebSocket | null>(null)
  const retryRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const mountedRef = useRef(true)

  useEffect(() => {
    mountedRef.current = true

    const connect = () => {
      if (!mountedRef.current) return

      // Clean up any existing connection
      if (wsRef.current) {
        wsRef.current.onclose = null
        wsRef.current.close()
      }

      try {
        const ws = createWebSocket((msg) => {
          if (mountedRef.current) {
            setLastMessage(msg as WSMessage)
          }
        })

        ws.onopen = () => {
          if (mountedRef.current) {
            console.log('[WS] connected')
            setConnected(true)
          }
        }

        ws.onclose = (e) => {
          if (mountedRef.current) {
            console.log('[WS] closed', e.code, e.reason)
            setConnected(false)
            // Retry after 3s
            retryRef.current = setTimeout(connect, 3000)
          }
        }

        ws.onerror = (e) => {
          console.warn('[WS] error — will retry', e)
          // onclose fires after onerror, so retry is handled there
        }

        wsRef.current = ws
      } catch (e) {
        console.warn('[WS] failed to create socket:', e)
        if (mountedRef.current) {
          retryRef.current = setTimeout(connect, 3000)
        }
      }
    }

    connect()

    return () => {
      mountedRef.current = false
      if (retryRef.current) clearTimeout(retryRef.current)
      if (wsRef.current) {
        wsRef.current.onclose = null
        wsRef.current.close()
      }
    }
  }, [])

  return { lastMessage, connected }
}
