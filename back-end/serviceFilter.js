const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]

// same time ranges as the search page's time-of-day filter
const TIMES_OF_DAY = {
    morning: { start: "00:00", end: "12:00" },
    afternoon: { start: "12:00", end: "17:00" },
    evening: { start: "17:00", end: "24:00" }
}

// a listing matches when every word of the keyword appears in its title, provider name or category
function matchesKeyword(service, keyword) {
    const searchableText = `${service.title ?? ""} ${service.provider ?? ""} ${service.category ?? ""}`.toLowerCase()
    return keyword.toLowerCase().split(/\s+/).filter(Boolean).every(word => searchableText.includes(word))
}

// a listing is available at a time of day when its hours overlap that range
function isAvailableAt(service, timeOfDay) {
    const { start, end } = TIMES_OF_DAY[timeOfDay]
    const { startTime, endTime } = service.availability ?? {}
    return Boolean(startTime && endTime) && startTime < end && endTime > start
}

function filterServices(services, { q = "", category, minPrice, maxPrice, minRating, day, time } = {}) {
    return services.filter(service =>
        matchesKeyword(service, q)
        && (category === undefined || service.category === category)
        && (minPrice === undefined || service.price >= minPrice)
        && (maxPrice === undefined || service.price <= maxPrice)
        && (minRating === undefined || (service.rating ?? -1) >= minRating)
        && (day === undefined || (service.availability?.days ?? []).includes(day))
        && (time === undefined || isAvailableAt(service, time))
    )
}

module.exports = { DAYS, TIMES_OF_DAY, filterServices }
