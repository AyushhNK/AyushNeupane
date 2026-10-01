
export default function Footer() {
    return (
        <footer className="bg-linear-to-t from-black/60 to-transparent pt-24 pb-8">
            <div className="max-w-6xl mx-auto px-6 flex flex-col sm:flex-row gap-2 justify-between text-sm text-mist">
                <p>&copy; {new Date().getFullYear()} Ayush Neupane</p>
                <p>Built in Kathmandu, resting on the seafloor.</p>
            </div>
        </footer>
    )
}
