import { InterviewProvider } from '../Features/AiReports/Interview.Context.jsx'
import { ProcessingProvider, useProcessing } from '../contexts/Processing.Context.jsx'
import { SocketProvider } from '../contexts/Socket.Context.jsx'
import GlobalProcessingOverlay from './GlobalProcessingOverlay.jsx'
import ProcessingNavigationGuard from './ProcessingNavigationGuard.jsx'

function AuthenticatedContent({ children }) {
  const { isProcessing } = useProcessing()

  return (
    <>
      <div inert={isProcessing}>
        <ProcessingNavigationGuard />
        {children}
      </div>
      <GlobalProcessingOverlay />
    </>
  )
}

export default function AuthenticatedProviders({ children }) {
  return (
    <SocketProvider>
      <ProcessingProvider>
        <InterviewProvider>
          <AuthenticatedContent>{children}</AuthenticatedContent>
        </InterviewProvider>
      </ProcessingProvider>
    </SocketProvider>
  )
}
