import SubscriptionForm from './components/SubscriptionForm'
import './App.css'

function App() {
  return (
    <main className="app">
      <header className="app-header">
        <h1>Pharmacy Subscription</h1>
        <p>Manage your pharmacy subscription plans</p>
      </header>
      <SubscriptionForm />
    </main>
  )
}

export default App
