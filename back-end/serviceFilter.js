// a listing matches when every word of the keyword appears in its title, provider name or category
function matchesKeyword(service, keyword) {
    const searchableText = `${service.title ?? ""} ${service.provider ?? ""} ${service.category ?? ""}`.toLowerCase()
    return keyword.toLowerCase().split(/\s+/).filter(Boolean).every(word => searchableText.includes(word))
}

function filterServices(services, { q = "" } = {}) {
    return services.filter(service => matchesKeyword(service, q))
}

module.exports = { filterServices }
