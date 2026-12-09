import { afterEach, describe, expect, it, vi } from 'vitest'

const CONFIG_KEY = 'storyforge-ai-config'
const SESSION_KEY = 'storyforge-ai-api-key-session'
const REMEMBER_KEY = 'storyforge-ai-api-key-remember'

async function freshStore() {
  vi.resetModules()
  const mod = await import('../../src/stores/ai-config')
  return mod.useAIConfigStore
}

afterEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  vi.resetModules()
})

describe('R-AI-CONFIG · API Key 存储策略', () => {
  it('默认只把 API Key 存入 sessionStorage,localStorage 配置不落 key', async () => {
    const useAIConfigStore = await freshStore()
    useAIConfigStore.getState().setConfig({ apiKey: 'sk-session' })

    expect(useAIConfigStore.getState().rememberApiKey).toBe(false)
    expect(sessionStorage.getItem(SESSION_KEY)).toBe('sk-session')
    expect(JSON.parse(localStorage.getItem(CONFIG_KEY) || '{}').apiKey).toBe('')
    expect(localStorage.getItem(REMEMBER_KEY)).toBe('false')
  })

  it('显式记住本机时才把 API Key 写入 localStorage', async () => {
    const useAIConfigStore = await freshStore()
    useAIConfigStore.getState().setRememberApiKey(true)
    useAIConfigStore.getState().setConfig({ apiKey: 'sk-local' })

    expect(useAIConfigStore.getState().rememberApiKey).toBe(true)
    expect(sessionStorage.getItem(SESSION_KEY)).toBeNull()
    expect(JSON.parse(localStorage.getItem(CONFIG_KEY) || '{}').apiKey).toBe('sk-local')
    expect(localStorage.getItem(REMEMBER_KEY)).toBe('true')
  })

  it('兼容旧版 localStorage 配置:已有 apiKey 初始化为已记住状态', async () => {
    localStorage.setItem(CONFIG_KEY, JSON.stringify({
      provider: 'deepseek',
      apiKey: 'sk-legacy',
      model: 'deepseek-chat',
      baseUrl: 'https://api.deepseek.com/v1',
      temperature: 0.7,
      maxTokens: 0,
    }))

    const useAIConfigStore = await freshStore()

    expect(useAIConfigStore.getState().rememberApiKey).toBe(true)
    expect(useAIConfigStore.getState().config.apiKey).toBe('sk-legacy')
  })

  it('已下线的 Agnes 模型加载时改写成 agnes-3.0-flash，并保留密钥与地址', async () => {
    localStorage.setItem(REMEMBER_KEY, 'true')
    localStorage.setItem(CONFIG_KEY, JSON.stringify({
      provider: 'agnes',
      apiKey: 'sk-agnes',
      model: 'agnes-2.0-flash',
      baseUrl: 'https://apihub.agnes-ai.com/v1',
      temperature: 0.7,
      maxTokens: 0,
    }))
    localStorage.setItem('storyforge-ai-presets', JSON.stringify([{
      id: 'p1',
      name: '旧 Agnes',
      config: {
        provider: 'agnes',
        apiKey: 'sk-agnes',
        model: 'agnes-1.5-flash',
        baseUrl: 'https://apihub.agnes-ai.com/v1',
        temperature: 0.7,
        maxTokens: 0,
      },
    }]))

    const useAIConfigStore = await freshStore()
    const { config, presets } = useAIConfigStore.getState()

    expect(config.model).toBe('agnes-3.0-flash')
    expect(config.apiKey).toBe('sk-agnes')
    expect(config.baseUrl).toBe('https://apihub.agnes-ai.com/v1')
    expect(JSON.parse(localStorage.getItem(CONFIG_KEY) || '{}').model).toBe('agnes-3.0-flash')
    expect(presets[0].config.model).toBe('agnes-3.0-flash')
    expect(JSON.parse(localStorage.getItem('storyforge-ai-presets') || '[]')[0].config.model).toBe('agnes-3.0-flash')
  })

  it('session-only 模式保存预设时不把当前 API Key 写进预设 localStorage', async () => {
    const useAIConfigStore = await freshStore()
    useAIConfigStore.getState().setConfig({ apiKey: 'sk-session' })
    useAIConfigStore.getState().saveAsPreset('会话预设')

    const presets = JSON.parse(localStorage.getItem('storyforge-ai-presets') || '[]')
    expect(presets[0].config.apiKey).toBe('')
  })
})
