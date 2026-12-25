function App() {
  return (
    <div className="min-h-screen bg-secondary flex flex-col
                    items-center justify-center text-white">
      <h1 className="text-6xl font-bold">
        Park<span className="text-emerald-400">Share</span>
      </h1>

      <p className="mt-4 text-xl text-gray-300">
        Smart Parking Reservation System
      </p>

      <button className="mt-8 bg-primary px-8 py-3 rounded-xl
                         hover:bg-emerald-700 transition">
        Find Parking
      </button>
    </div>
  )
}

export default App