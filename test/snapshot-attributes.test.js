import assert from 'node:assert/strict'
import test from 'node:test'
import Camera from '../devices/camera.js'

function publish(cache, cacheType = 'interval', timestamp = 1700000010) {
    const messages = []
    Camera.prototype.publishSnapshot.call({
        discoveryPublished: true,
        entity: { snapshot: { topic: 'image', json_attributes_topic: 'attributes' } },
        data: { snapshot: { cache, cacheType, timestamp } },
        mqttPublish: (topic, payload) => messages.push({ topic, payload })
    })
    assert.deepEqual(messages.map(m => m.topic), ['image', 'attributes'])
    assert.equal(messages[0].payload, cache)
    return JSON.parse(messages[1].payload)
}

test('the Ring timestamp belongs to the image, independent of fetch time and type', () => {
    const image = Object.assign(Buffer.from('image'), { timeMillis: 1700000000123 })
    for (const type of ['interval', 'on-demand', 'motion', 'ding']) {
        assert.deepEqual(publish(image, type), {
            timestamp: 1700000010, type, ringTimestampMs: 1700000000123
        })
    }
    assert.equal(publish(image, 'interval', 1700000020).ringTimestampMs, 1700000000123)
})

test('no Ring timestamp is inferred from local or HTTP response time', () => {
    const empty = Object.assign(Buffer.alloc(0), { timeMillis: 1700000000123 })
    assert.deepEqual(publish(empty), { timestamp: 1700000010, type: 'interval' })
    for (const timeMillis of [undefined, null, NaN, 0, -1, 1.5, Infinity, Number.MAX_SAFE_INTEGER + 1]) {
        const image = Object.assign(Buffer.from('image'), { timeMillis, responseTimestamp: 1700000000000 })
        assert.deepEqual(publish(image), { timestamp: 1700000010, type: 'interval' })
    }
})
