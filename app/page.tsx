'use client'

import { useState, useRef, useEffect } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { Send, Loader2, Sparkles, RefreshCw, ChevronDown, ChevronUp, ExternalLink } from 'lucide-react'

// CRITICAL: Use exact RAG_ID from orchestrator
const RAG_ID = '698c462c67a82d6d27bddf5e'
const AGENT_ID = '698c4646c5ee53a2ef38a2d1'

// Emerald theme variables - glassmorphic design
const THEME_VARS = {
  '--background': '160 35% 96%',
  '--foreground': '160 35% 8%',
  '--card': '160 30% 99%',
  '--card-foreground': '160 35% 8%',
  '--popover': '160 30% 99%',
  '--popover-foreground': '160 35% 8%',
  '--primary': '160 85% 35%',
  '--primary-foreground': '0 0% 100%',
  '--secondary': '160 30% 93%',
  '--secondary-foreground': '160 35% 12%',
  '--accent': '45 95% 50%',
  '--accent-foreground': '160 35% 8%',
  '--destructive': '0 84% 60%',
  '--destructive-foreground': '0 0% 98%',
  '--muted': '160 25% 90%',
  '--muted-foreground': '160 25% 40%',
  '--border': '160 28% 88%',
  '--input': '160 25% 85%',
  '--ring': '160 85% 35%',
  '--radius': '0.875rem',
} as React.CSSProperties

interface Message {
  id: string
  role: 'user' | 'agent'
  content: string
  sources?: string
  relatedTopics?: string
  timestamp: Date
}

// Markdown renderer for agent responses
function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-2">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### '))
          return (
            <h4 key={i} className="font-semibold text-sm mt-3 mb-1">
              {line.slice(4)}
            </h4>
          )
        if (line.startsWith('## '))
          return (
            <h3 key={i} className="font-semibold text-base mt-3 mb-1">
              {line.slice(3)}
            </h3>
          )
        if (line.startsWith('# '))
          return (
            <h2 key={i} className="font-bold text-lg mt-4 mb-2">
              {line.slice(2)}
            </h2>
          )
        if (line.startsWith('- ') || line.startsWith('* '))
          return (
            <li key={i} className="ml-4 list-disc text-sm">
              {formatInline(line.slice(2))}
            </li>
          )
        if (/^\d+\.\s/.test(line))
          return (
            <li key={i} className="ml-4 list-decimal text-sm">
              {formatInline(line.replace(/^\d+\.\s/, ''))}
            </li>
          )
        if (!line.trim()) return <div key={i} className="h-1" />
        return (
          <p key={i} className="text-sm leading-relaxed">
            {formatInline(line)}
          </p>
        )
      })}
    </div>
  )
}

function formatInline(text: string) {
  // Handle **bold** markers and links
  const parts = text.split(/(\*\*.*?\*\*|\[.*?\]\(.*?\))/g)
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={i} className="font-semibold">
          {part.slice(2, -2)}
        </strong>
      )
    }
    // Handle markdown links [text](url)
    const linkMatch = part.match(/\[(.*?)\]\((.*?)\)/)
    if (linkMatch) {
      return (
        <a
          key={i}
          href={linkMatch[2]}
          target="_blank"
          rel="noopener noreferrer"
          className="text-primary hover:underline inline-flex items-center gap-1"
        >
          {linkMatch[1]}
          <ExternalLink className="h-3 w-3" />
        </a>
      )
    }
    return part
  })
}

// Message component
function MessageBubble({ message, isExpanded, onToggleExpand }: {
  message: Message
  isExpanded: boolean
  onToggleExpand: () => void
}) {
  const isUser = message.role === 'user'

  if (isUser) {
    return (
      <div className="flex justify-end mb-4">
        <div className="max-w-[80%] bg-primary text-primary-foreground px-4 py-3 rounded-[0.875rem] shadow-md">
          <p className="text-sm leading-relaxed">{message.content}</p>
        </div>
      </div>
    )
  }

  const hasSources = message.sources && message.sources !== 'N/A' && message.sources.trim() !== ''
  const hasRelated = message.relatedTopics && message.relatedTopics.trim() !== ''

  return (
    <div className="flex justify-start mb-4">
      <div className="max-w-[85%]">
        {/* Agent avatar */}
        <div className="flex items-start gap-3">
          <div className="flex-shrink-0 w-8 h-8 rounded-full bg-gradient-to-br from-primary to-accent flex items-center justify-center shadow-md">
            <Sparkles className="h-4 w-4 text-white" />
          </div>

          <div className="flex-1">
            {/* Main answer */}
            <div className="bg-card/80 backdrop-blur-lg border border-white/20 px-4 py-3 rounded-[0.875rem] shadow-lg">
              {renderMarkdown(message.content)}
            </div>

            {/* Sources section */}
            {hasSources && (
              <div className="mt-2 bg-muted/50 backdrop-blur-sm border border-border/50 rounded-[0.875rem] overflow-hidden">
                <button
                  onClick={onToggleExpand}
                  className="w-full px-4 py-2 flex items-center justify-between text-sm font-medium text-muted-foreground hover:bg-muted/30 transition-colors"
                >
                  <span>Sources</span>
                  {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                </button>
                {isExpanded && (
                  <div className="px-4 pb-3 pt-1">
                    <p className="text-xs text-muted-foreground leading-relaxed">{message.sources}</p>
                  </div>
                )}
              </div>
            )}

            {/* Related topics */}
            {hasRelated && (
              <div className="mt-2 flex flex-wrap gap-2">
                {message.relatedTopics.split(',').map((topic, i) => (
                  <Badge key={i} variant="secondary" className="text-xs rounded-full">
                    {topic.trim()}
                  </Badge>
                ))}
              </div>
            )}

            <p className="text-xs text-muted-foreground mt-2 ml-1">
              {message.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}

// Typing indicator
function TypingIndicator() {
  return (
    <div className="flex justify-start mb-4">
      <div className="flex items-start gap-3">
        <div className="flex-shrink-0 w-8 h-8 rounded-full bg-gradient-to-br from-primary to-accent flex items-center justify-center shadow-md">
          <Sparkles className="h-4 w-4 text-white" />
        </div>
        <div className="bg-card/80 backdrop-blur-lg border border-white/20 px-5 py-3 rounded-[0.875rem] shadow-lg">
          <div className="flex gap-1">
            <span className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
            <span className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
            <span className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
          </div>
        </div>
      </div>
    </div>
  )
}

export default function Home() {
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')
  const [expandedMessageId, setExpandedMessageId] = useState<string | null>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  // Auto-scroll to bottom
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [messages, isLoading])

  const handleSend = async (messageText?: string) => {
    const textToSend = messageText || input.trim()
    if (!textToSend || isLoading) return

    setError('')
    setInput('')

    // Add user message
    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: textToSend,
      timestamp: new Date()
    }
    setMessages(prev => [...prev, userMessage])
    setIsLoading(true)

    try {
      // Build conversation history for context
      const conversationHistory = messages.map(msg => ({
        role: msg.role,
        content: msg.content
      }))

      const result = await callAIAgent(textToSend, AGENT_ID)

      if (result.success && result.response) {
        const agentData = result.response

        // Extract answer from result.data.answer or fallback to summary
        let answer = agentData?.result?.data?.answer ?? agentData?.result?.summary ?? 'I received your message but couldn\'t generate a proper response.'

        // Extract sources and related topics
        let sources = agentData?.result?.data?.sources ?? ''
        let relatedTopics = agentData?.result?.data?.related_topics ?? ''

        // Handle if sources/related_topics are arrays (convert to string)
        if (Array.isArray(sources)) {
          sources = sources.join(', ')
        }
        if (Array.isArray(relatedTopics)) {
          relatedTopics = relatedTopics.join(', ')
        }

        const agentMessage: Message = {
          id: (Date.now() + 1).toString(),
          role: 'agent',
          content: answer,
          sources: sources,
          relatedTopics: relatedTopics,
          timestamp: new Date()
        }

        setMessages(prev => [...prev, agentMessage])
      } else {
        setError('Failed to get response from agent. Please try again.')
      }
    } catch (err) {
      console.error('Error calling agent:', err)
      setError('An error occurred while processing your request.')
    } finally {
      setIsLoading(false)
    }
  }

  const handleNewChat = () => {
    setMessages([])
    setError('')
    setInput('')
    setExpandedMessageId(null)
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  const suggestionChips = [
    'What is Lyzr?',
    'View Case Studies',
    'API Documentation',
    'Pricing Information'
  ]

  return (
    <div style={THEME_VARS} className="min-h-screen bg-background text-foreground">
      {/* Gradient background overlay */}
      <div className="fixed inset-0 bg-gradient-to-br from-[hsl(160,40%,94%)] via-[hsl(180,35%,93%)] to-[hsl(140,40%,94%)] -z-10" />

      {/* Main container */}
      <div className="flex flex-col h-screen">
        {/* Header */}
        <header className="border-b border-border/50 bg-card/60 backdrop-blur-xl shadow-sm">
          <div className="max-w-5xl mx-auto px-4 py-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary to-accent flex items-center justify-center shadow-lg">
                <Sparkles className="h-5 w-5 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-bold tracking-tight">Sales Support</h1>
                <p className="text-xs text-muted-foreground">Powered by Lyzr AI</p>
              </div>
            </div>
            <Button
              onClick={handleNewChat}
              variant="outline"
              size="sm"
              className="rounded-full bg-white/50 backdrop-blur-sm border-white/20 shadow-md hover:bg-white/70"
            >
              <RefreshCw className="h-4 w-4 mr-2" />
              New Chat
            </Button>
          </div>
        </header>

        {/* Messages area */}
        <div className="flex-1 overflow-hidden">
          <div ref={scrollRef} className="h-full overflow-y-auto">
            <div className="max-w-5xl mx-auto px-4 py-6">
              {messages.length === 0 ? (
                // Welcome screen
                <div className="flex items-center justify-center min-h-[calc(100vh-16rem)]">
                  <div className="text-center max-w-2xl">
                    <div className="w-20 h-20 rounded-full bg-gradient-to-br from-primary to-accent flex items-center justify-center shadow-2xl mx-auto mb-6">
                      <Sparkles className="h-10 w-10 text-white" />
                    </div>
                    <h2 className="text-3xl font-bold tracking-tight mb-3">
                      Welcome to Lyzr Sales Support
                    </h2>
                    <p className="text-muted-foreground mb-8 leading-relaxed">
                      Ask me anything about Lyzr products, API documentation, case studies, pricing, or company information. I'm here to help!
                    </p>

                    {/* Suggestion chips */}
                    <div className="flex flex-wrap gap-3 justify-center">
                      {suggestionChips.map((chip, i) => (
                        <button
                          key={i}
                          onClick={() => handleSend(chip)}
                          className="px-5 py-2.5 bg-card/80 backdrop-blur-lg border border-white/20 rounded-full text-sm font-medium hover:bg-primary hover:text-primary-foreground transition-all duration-300 shadow-lg hover:shadow-xl hover:scale-105"
                        >
                          {chip}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                // Chat messages
                <div className="space-y-1">
                  {messages.map((msg) => (
                    <MessageBubble
                      key={msg.id}
                      message={msg}
                      isExpanded={expandedMessageId === msg.id}
                      onToggleExpand={() => setExpandedMessageId(expandedMessageId === msg.id ? null : msg.id)}
                    />
                  ))}
                  {isLoading && <TypingIndicator />}
                </div>
              )}

              {/* Error display */}
              {error && (
                <div className="mt-4 p-4 bg-destructive/10 border border-destructive/20 rounded-[0.875rem] text-destructive text-sm">
                  {error}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Input section */}
        <div className="border-t border-border/50 bg-card/60 backdrop-blur-xl shadow-lg">
          <div className="max-w-5xl mx-auto px-4 py-4">
            <div className="flex gap-3 items-end">
              <div className="flex-1 relative">
                <textarea
                  ref={inputRef as any}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="Ask about Lyzr..."
                  disabled={isLoading}
                  rows={1}
                  className="w-full px-4 py-3 pr-12 bg-input/50 backdrop-blur-sm border border-border rounded-[0.875rem] resize-none focus:outline-none focus:ring-2 focus:ring-ring text-sm leading-relaxed max-h-32 disabled:opacity-50 disabled:cursor-not-allowed"
                  style={{ minHeight: '48px' }}
                />
              </div>
              <Button
                onClick={() => handleSend()}
                disabled={!input.trim() || isLoading}
                size="lg"
                className="h-12 w-12 rounded-full bg-primary hover:bg-primary/90 shadow-lg hover:shadow-xl transition-all duration-300 hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100"
              >
                {isLoading ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  <Send className="h-5 w-5" />
                )}
              </Button>
            </div>
            <p className="text-xs text-muted-foreground mt-2 text-center">
              Press Enter to send, Shift+Enter for new line
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
