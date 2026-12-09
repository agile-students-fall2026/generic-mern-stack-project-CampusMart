import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import axios from 'axios'
import Header from './Header'
import ServiceCard from './ServiceCard'
import './Search.css'

const SORT_OPTIONS = [
  { value: 'recommended', label: 'Recommended' },
  { value: 'price-low', label: 'Price: low to high' },
  { value: 'price-high', label: 'Price: high to low' },
  { value: 'rating', label: 'Highest rated' },
  { value: 'newest', label: 'Newest listings' },
]

const RATING_OPTIONS = [
  { value: '', label: 'Any rating' },
  { value: '3', label: '3 / 5 or higher' },
  { value: '4', label: '4 / 5 or higher' },
  { value: '4.5', label: '4.5 / 5 or higher' },
]

const DAY_OPTIONS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

// the back-end decides which hours count as morning, afternoon and evening
const TIME_OPTIONS = [
  { value: 'morning', label: 'Morning' },
  { value: 'afternoon', label: 'Afternoon' },
  { value: 'evening', label: 'Evening' },
]

const EMPTY_FILTERS = { category: '', minPrice: '', maxPrice: '', minRating: '', day: '', time: '' }

// wait for a short pause in typing before searching, so every keystroke doesn't send a request
const SEARCH_DELAY_MS = 250

function describeFilters(filters) {
  const descriptions = []
  if (filters.category) descriptions.push(filters.category)
  if (filters.minPrice) descriptions.push(`From $${filters.minPrice}`)
  if (filters.maxPrice) descriptions.push(`Up to $${filters.maxPrice}`)
  if (filters.minRating) descriptions.push(`${filters.minRating} / 5`)
  if (filters.day) descriptions.push(filters.day)
  if (filters.time) descriptions.push(TIME_OPTIONS.find(option => option.value === filters.time).label)
  return descriptions.join(' · ')
}

export default function Search({ services }) {
  const [categories, setCategories] = useState([])
  const [searchParams, setSearchParams] = useSearchParams()
  const [openMenu, setOpenMenu] = useState(null)
  const [draftFilters, setDraftFilters] = useState(EMPTY_FILTERS)
  const [draftSort, setDraftSort] = useState('recommended')
  const [resultIds, setResultIds] = useState(null)
  const [searchError, setSearchError] = useState('')

  const keyword = searchParams.get('q') ?? ''
  const sortParam = searchParams.get('sort')
  const sort = SORT_OPTIONS.some(option => option.value === sortParam) ? sortParam : 'recommended'
  const timeParam = searchParams.get('time')
  const filters = {
    category: searchParams.get('category') ?? '',
    minPrice: searchParams.get('minPrice') ?? '',
    maxPrice: searchParams.get('maxPrice') ?? '',
    minRating: searchParams.get('minRating') ?? '',
    day: searchParams.get('day') ?? '',
    time: TIME_OPTIONS.some(option => option.value === timeParam) ? timeParam : '',
  }

  useEffect(() => {
    axios.get('/api/categories')
      .then(response => setCategories(response.data))
      .catch(console.error)
  }, [])

  // the back-end searches, filters and sorts the listings in the database; this key changes whenever any of them change
  const searchKey = JSON.stringify({ q: keyword.trim(), sort, ...filters })

  useEffect(() => {
    const controller = new AbortController()
    const timer = setTimeout(() => {
      axios.get('/api/services', { params: JSON.parse(searchKey), signal: controller.signal })
        .then(response => {
          setResultIds(response.data.map(service => service.id))
          setSearchError('')
        })
        .catch(error => {
          if (axios.isCancel(error)) return
          setResultIds([])
          setSearchError(error.response?.data?.error ?? 'Could not load services. Please try again.')
        })
    }, SEARCH_DELAY_MS)

    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [searchKey])

  // the back-end decides which listings match and their order, while the services prop keeps changes made elsewhere in the app, such as paused listings
  const servicesById = new Map(services.map(service => [service.id, service]))
  const results = (resultIds ?? [])
    .map(id => servicesById.get(id))
    .filter(service => service && service.status !== 'Paused')
  const isLoading = resultIds === null

  function updateSearchParams(changes) {
    setSearchParams(currentParams => {
      const nextParams = new URLSearchParams(currentParams)
      Object.entries(changes).forEach(([key, value]) => {
        if (value) nextParams.set(key, value)
        else nextParams.delete(key)
      })
      return nextParams
    }, { replace: true })
  }

  function openFilters() {
    setDraftFilters(filters)
    setOpenMenu('filters')
  }

  function openSort() {
    setDraftSort(sort)
    setOpenMenu('sort')
  }

  function applyFilters() {
    updateSearchParams(draftFilters)
    setOpenMenu(null)
  }

  function applySort() {
    updateSearchParams({ sort: draftSort === 'recommended' ? '' : draftSort })
    setOpenMenu(null)
  }

  const resultsLabel = isLoading ? 'Searching…' : `${results.length} ${results.length === 1 ? 'result' : 'results'}${keyword.trim() ? ` for ${keyword.trim()}` : ''} · NYU`
  const selectedSortLabel = SORT_OPTIONS.find(option => option.value === draftSort).label

  return (
    <div className='search'>
      <Header />
      <section>
        <h1>
          All services
        </h1>

        <form role='search' onSubmit={event => event.preventDefault()}>
          <label className='search-field'>
            <strong>
              Search services
            </strong>
            <input
              type='search'
              value={keyword}
              placeholder='Look up services...'
              onChange={event => updateSearchParams({ q: event.target.value })}
            />
          </label>

          <div className='search-actions'>
            <button type='submit'>
              Search
            </button>
            <button type='button' onClick={openFilters}>
              Filter
            </button>
            <button type='button' onClick={openSort}>
              Sort
            </button>
          </div>
        </form>

        <p className='search-summary' aria-live='polite'>
          {resultsLabel}
        </p>

        {results.map(service => (
          <ServiceCard key={service.id} details={service} />
        ))}

        {searchError && (
          <p className='search-empty-filters' role='alert'>
            {searchError}
          </p>
        )}

        {!isLoading && results.length === 0 && (
          <>
            <div className='search-empty'>
              <h2>
                No matching services
              </h2>
              <p>
                Try a different keyword or remove your filters to see more student services.
              </p>
              {describeFilters(filters) && (
                <p className='search-empty-filters'>
                  {describeFilters(filters)}
                </p>
              )}
            </div>
            <button type='button' className='search-wide-button' onClick={() => updateSearchParams(EMPTY_FILTERS)}>
              Clear filters
            </button>
            <button type='button' className='search-wide-button' onClick={() => setSearchParams({}, { replace: true })}>
              Browse all services
            </button>
          </>
        )}
      </section>

      {openMenu === 'filters' && (
        <div className='search-backdrop'>
          <div className='search-modal' role='dialog' aria-modal='true' aria-labelledby='filter-title'>
            <h2 id='filter-title'>
              Filter services
            </h2>

            <div className='search-field'>
              <strong>
                Category
              </strong>
              <span>
                {draftFilters.category || 'All categories'}
              </span>
            </div>
            <div className='search-modal-row'>
              <button type='button' onClick={() => setDraftFilters({ ...draftFilters, category: '' })}>
                All categories
              </button>
              <button type='button' onClick={() => setOpenMenu('categories')}>
                Choose category
              </button>
            </div>

            <label className='search-field'>
              <strong>
                Minimum price
              </strong>
              <input
                type='number'
                min='0'
                inputMode='numeric'
                placeholder='$0'
                value={draftFilters.minPrice}
                onChange={event => setDraftFilters({ ...draftFilters, minPrice: event.target.value })}
              />
            </label>

            <label className='search-field'>
              <strong>
                Maximum price
              </strong>
              <input
                type='number'
                min='0'
                inputMode='numeric'
                placeholder='No limit'
                value={draftFilters.maxPrice}
                onChange={event => setDraftFilters({ ...draftFilters, maxPrice: event.target.value })}
              />
            </label>

            <label className='search-field'>
              <strong>
                Available day
              </strong>
              <select
                value={draftFilters.day}
                onChange={event => setDraftFilters({ ...draftFilters, day: event.target.value })}
              >
                <option value=''>
                  Any day
                </option>
                {DAY_OPTIONS.map(day => (
                  <option key={day} value={day}>
                    {day}
                  </option>
                ))}
              </select>
            </label>

            <label className='search-field'>
              <strong>
                Available time
              </strong>
              <select
                value={draftFilters.time}
                onChange={event => setDraftFilters({ ...draftFilters, time: event.target.value })}
              >
                <option value=''>
                  Any time
                </option>
                {TIME_OPTIONS.map(option => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>

            <label className='search-field'>
              <strong>
                Minimum rating
              </strong>
              <select
                value={draftFilters.minRating}
                onChange={event => setDraftFilters({ ...draftFilters, minRating: event.target.value })}
              >
                {RATING_OPTIONS.map(option => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>

            <p>
              University: NYU
            </p>

            <button type='button' className='search-wide-button' onClick={applyFilters}>
              Apply filters
            </button>
            <button type='button' className='search-wide-button' onClick={() => setDraftFilters(EMPTY_FILTERS)}>
              Reset filters
            </button>
            <button type='button' className='search-wide-button' onClick={() => setOpenMenu(null)}>
              Close
            </button>
          </div>
        </div>
      )}

      {openMenu === 'categories' && (
        <div className='search-backdrop'>
          <div className='search-modal' role='dialog' aria-modal='true' aria-labelledby='category-title'>
            <h2 id='category-title'>
              Choose a category
            </h2>
            <p>
              {draftFilters.category || 'All categories'} selected
            </p>

            {['', ...categories].map(category => (
              <button
                type='button'
                key={category || 'all'}
                className='search-wide-button'
                aria-pressed={draftFilters.category === category}
                onClick={() => setDraftFilters({ ...draftFilters, category })}
              >
                {category || 'All categories'}
              </button>
            ))}

            <button type='button' className='search-wide-button' onClick={() => setOpenMenu('filters')}>
              Done
            </button>
          </div>
        </div>
      )}

      {openMenu === 'sort' && (
        <div className='search-backdrop'>
          <div className='search-modal' role='dialog' aria-modal='true' aria-labelledby='sort-title'>
            <h2 id='sort-title'>
              Sort services
            </h2>

            <div className='search-field'>
              <strong>
                Selected sort
              </strong>
              <span>
                {selectedSortLabel}
              </span>
            </div>

            {SORT_OPTIONS.map(option => (
              <button
                type='button'
                key={option.value}
                className='search-wide-button'
                aria-pressed={draftSort === option.value}
                onClick={() => setDraftSort(option.value)}
              >
                {option.label}{draftSort === option.value && ' · Selected'}
              </button>
            ))}

            <button type='button' className='search-wide-button' onClick={applySort}>
              Apply sort
            </button>
            <button type='button' className='search-wide-button' onClick={() => setOpenMenu(null)}>
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
