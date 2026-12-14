import { mock } from "node:test"
import { readFileSync } from "node:fs"
import Service from "../../Service.js"
import Profile from "../../models/Profile.js"

const readJson = file => JSON.parse(readFileSync(new URL(`../../${file}`, import.meta.url)))
const sampleServices = readJson("services.json")
const sampleProfiles = readJson("users.json")

// keeps listings and their providers' profiles in memory so tests never read from or write to the shared Atlas database
export function mockServices() {
    const services = structuredClone(sampleServices)
    const profiles = structuredClone(sampleProfiles)

    const mocks = [
        mock.method(Service, "find", () => ({
            lean: async () => structuredClone(services)
        })),
        mock.method(Service, "findOne", ({ id }) => ({
            lean: async () => structuredClone(services.find(service => service.id === id) ?? null)
        })),
        mock.method(Service, "findOneAndUpdate", ({ id }, { $set }) => ({
            lean: async () => {
                const service = services.find(service => service.id === id)
                return service ? structuredClone(Object.assign(service, $set)) : null
            }
        })),
        mock.method(Service, "create", async (fields) => {
            const service = new Service(fields)
            await service.validate()
            services.push(service.toObject())
            return service
        }),
        mock.method(Profile, "find", () => ({
            lean: async () => structuredClone(profiles)
        })),
        mock.method(Profile, "findOne", async ({ id }) => {
            return profiles.find(profile => profile.id === id) ?? null
        })
    ]

    return () => mocks.forEach(method => method.mock.restore())
}
