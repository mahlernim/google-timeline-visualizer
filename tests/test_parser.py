from datetime import date
import json
from pathlib import Path

from visualizer import (
    extract_journal_route_points,
    extract_timeline_points,
    format_distance,
    parse_coordinate,
    resolve_title_template,
)


def test_journal_route_prefers_usable_detail_and_keeps_semantic_backup_outside_coverage():
    data = {
        "rawSignals": [
            {"position": {
                "LatLng": "37.5000,127.0000",
                "timestamp": "2025-08-01T00:00:00Z",
                "accuracyMeters": 12,
            }},
            {"position": {
                "LatLng": "37.5100,127.0100",
                "timestamp": "2025-08-01T00:05:00Z",
                "accuracyMeters": 15,
            }},
            {"position": {
                "LatLng": "37.5200,127.0200",
                "timestamp": "2025-08-01T00:10:00Z",
                "accuracyMeters": 250,
            }},
        ],
        "semanticSegments": [
            {
                "startTime": "2025-08-01T00:02:00Z",
                "visit": {"topCandidate": {"placeLocation": "35.0,129.0"}},
            },
            {
                "startTime": "2025-08-01T02:00:00Z",
                "visit": {"topCandidate": {"placeLocation": "36.0,128.0"}},
            },
        ],
    }

    points, stats = extract_journal_route_points(data, year=2025)

    assert [(point["lat"], point["lon"]) for point in points] == [
        (37.5, 127.0),
        (37.51, 127.01),
        (36.0, 128.0),
    ]
    assert stats == {
        "detailed_input": 3,
        "detailed_usable": 2,
        "detailed_islands": 1,
        "semantic_backup": 1,
    }


def test_takeout_object_root():
    data = {
        "semanticSegments": [
            {
                "startTime": "2025-01-01T00:00:00Z",
                "timelinePath": [
                    {"point": "37.5°, 127.0°", "time": "2025-01-01T01:00:00Z"},
                ],
                "visit": {"topCandidate": {"placeLocation": {"latLng": "37.6°, 127.1°"}}},
            }
        ]
    }
    points = extract_timeline_points(data, 2025)
    assert [(p["lat"], p["lon"]) for p in points] == [(37.6, 127.1), (37.5, 127.0)]


def test_ios_array_root_and_activity():
    data = [
        {
            "startTime": "2024-05-01T01:00:00Z",
            "endTime": "2024-05-01T02:00:00Z",
            "activity": {"start": "geo:35.1,129.1", "end": {"latLng": "geo:35.2,129.2"}},
        },
        {
            "startTime": "2024-05-01T03:00:00Z",
            "visit": {"topCandidate": {"placeLocation": "geo:35.3,129.3"}},
        },
    ]
    points = extract_timeline_points(data, 2024)
    assert [(p["lat"], p["lon"]) for p in points] == [(35.1, 129.1), (35.2, 129.2), (35.3, 129.3)]


def test_standalone_paths_are_suppressed_only_during_semantic_coverage():
    data = [
        {
            "startTime": "2026-05-11T08:00:00Z",
            "endTime": "2026-05-11T22:00:00Z",
            "activity": {"start": "10,10", "end": "20,20"},
        },
        {
            "startTime": "2026-05-12T08:00:00Z",
            "endTime": "2026-05-12T22:00:00Z",
            "activity": {"start": "20,20", "end": "10,10"},
        },
        {
            "startTime": "2026-05-11T08:00:00Z",
            "endTime": "2026-05-12T23:00:00Z",
            "timelinePath": [
                {"point": "20,20", "time": "2026-05-11T13:00:00Z"},
                {"point": "10,10", "time": "2026-05-11T17:00:00Z"},
                {"point": "10,10", "time": "2026-05-12T13:00:00Z"},
                {"point": "20,20", "time": "2026-05-12T17:00:00Z"},
                {"point": "30,30", "time": "2026-05-12T22:30:00Z"},
            ],
        },
    ]

    points = extract_timeline_points(data, 2026)
    assert [(point["dt"].isoformat(), point["lat"]) for point in points] == [
        ("2026-05-11T08:00:00+00:00", 10.0),
        ("2026-05-11T22:00:00+00:00", 20.0),
        ("2026-05-12T08:00:00+00:00", 20.0),
        ("2026-05-12T22:00:00+00:00", 10.0),
        ("2026-05-12T22:30:00+00:00", 30.0),
    ]


def test_path_detail_inside_the_same_semantic_segment_is_preserved():
    data = [{
        "startTime": "2026-01-01T00:00:00Z",
        "endTime": "2026-01-01T02:00:00Z",
        "activity": {"start": "10,10", "end": "20,20"},
        "timelinePath": [{"point": "15,15", "time": "2026-01-01T01:00:00Z"}],
    }]

    points = extract_timeline_points(data, 2026)
    assert [point["lat"] for point in points] == [10.0, 15.0, 20.0]


def test_timezone_less_activity_keeps_start_path_end_order():
    data = [{
        "startTime": "2026-01-02T10:00:00",
        "endTime": "2026-01-01T16:00:00",
        "activity": {"start": "10,179", "end": "10,-178"},
        "timelinePath": [
            {"point": "10,-179", "durationMinutesOffsetFromStartTime": 120},
        ],
    }]

    points = extract_timeline_points(data)

    assert [point["lon"] for point in points] == [179.0, -179.0, -178.0]
    assert all(point["time_zone_missing"] for point in points)


def test_timezone_less_date_line_crossing_preserves_export_order():
    data = [
        {
            "startTime": "2026-01-02T10:00:00",
            "visit": {"topCandidate": {"placeLocation": "10,179"}},
        },
        {
            "startTime": "2026-01-01T15:00:00",
            "visit": {"topCandidate": {"placeLocation": "10,-179"}},
        },
    ]

    points = extract_timeline_points(data)

    assert [point["lon"] for point in points] == [179.0, -179.0]


def test_reverse_ordered_mixed_timezone_export_is_normalized_without_crashing():
    data = [
        {
            "startTime": "2026-03-10T10:00:00Z",
            "visit": {"topCandidate": {"placeLocation": "35,129"}},
        },
        {
            "startTime": "2026-02-10T10:00:00",
            "visit": {"topCandidate": {"placeLocation": "37,127"}},
        },
        {
            "startTime": "2026-01-10T10:00:00+09:00",
            "visit": {"topCandidate": {"placeLocation": "33,126"}},
        },
    ]

    points = extract_timeline_points(data)

    assert [point["lat"] for point in points] == [33.0, 37.0, 35.0]


def test_journal_route_accepts_mixed_timezone_sources_without_crashing():
    data = {
        "rawSignals": [
            {"position": {
                "LatLng": "10,179",
                "timestamp": "2026-01-02T10:00:00",
                "accuracyMeters": 10,
            }},
            {"position": {
                "LatLng": "10,-179",
                "timestamp": "2026-01-01T15:00:00Z",
                "accuracyMeters": 10,
            }},
        ],
        "semanticSegments": [{
            "startTime": "2026-01-01T02:00:00+09:00",
            "visit": {"topCandidate": {"placeLocation": "36,128"}},
        }],
    }

    points, stats = extract_journal_route_points(data, year=2026)

    assert [point["lon"] for point in points] == [179.0, -179.0]
    assert stats["detailed_usable"] == 2
    assert stats["semantic_backup"] == 0


def test_journal_timezone_less_raw_date_line_keeps_source_order():
    data = {"rawSignals": [
        {"position": {
            "LatLng": "10,179",
            "timestamp": "2026-01-02T10:00:00",
            "accuracyMeters": 10,
        }},
        {"position": {
            "LatLng": "10,-179",
            "timestamp": "2026-01-01T15:00:00",
            "accuracyMeters": 10,
        }},
    ]}

    points, stats = extract_journal_route_points(data, year=2026)

    assert [point["lon"] for point in points] == [179.0, -179.0]
    assert all(point["time_zone_missing"] for point in points)
    assert stats["semantic_backup"] == 0


def test_journal_without_detail_keeps_timezone_less_semantic_source_order():
    data = {"semanticSegments": [
        {
            "startTime": "2026-01-02T10:00:00",
            "visit": {"topCandidate": {"placeLocation": "10,179"}},
        },
        {
            "startTime": "2026-01-01T15:00:00",
            "visit": {"topCandidate": {"placeLocation": "10,-179"}},
        },
    ]}

    points, stats = extract_journal_route_points(data, year=2026)

    assert [point["lon"] for point in points] == [179.0, -179.0]
    assert stats["detailed_usable"] == 0
    assert stats["semantic_backup"] == 2


def test_coordinate_parser_supports_e7_and_rejects_invalid():
    assert parse_coordinate("375000000,1270000000") == (37.5, 127.0)
    assert parse_coordinate("geo:91,127") is None
    assert parse_coordinate(None) is None


def test_offset_path_timestamps_match_absolute_time_behavior():
    data = [
        {
            "startTime": "2026-01-01T00:00:00Z",
            "endTime": "2026-01-01T02:00:00Z",
            "timelinePath": [
                {"point": "37.0,127.0", "durationMinutesOffsetFromStartTime": "15"},
                {"point": "37.1,127.1", "durationMinutesOffsetFromStartTime": 60},
                {
                    "point": "37.2,127.2",
                    "time": "2026-01-01T01:30:00Z",
                    "durationMinutesOffsetFromStartTime": "5",
                },
            ],
        }
    ]

    points = extract_timeline_points(data, 2026)
    assert [point["dt"].isoformat() for point in points] == [
        "2026-01-01T00:15:00+00:00",
        "2026-01-01T01:00:00+00:00",
        "2026-01-01T01:30:00+00:00",
    ]


def test_invalid_offset_path_timestamps_are_ignored():
    data = [
        {
            "startTime": "2026-01-01T00:00:00Z",
            "endTime": "2026-01-01T01:00:00Z",
            "timelinePath": [
                {"point": "37.0,127.0", "durationMinutesOffsetFromStartTime": "-1"},
                {"point": "37.1,127.1", "durationMinutesOffsetFromStartTime": "unknown"},
                {"point": "37.2,127.2", "durationMinutesOffsetFromStartTime": "120"},
            ],
            "visit": {"topCandidate": {"placeLocation": "37.3,127.3"}},
        }
    ]

    points = extract_timeline_points(data, 2026)
    assert [(point["lat"], point["lon"]) for point in points] == [(37.3, 127.3)]


def test_date_range_filtering():
    data = [
        {
            "startTime": "2024-06-05T10:00:00Z",
            "visit": {"topCandidate": {"placeLocation": "37.1,127.1"}},
        },
        {
            "startTime": "2024-06-15T10:00:00Z",
            "visit": {"topCandidate": {"placeLocation": "37.2,127.2"}},
        },
        {
            "startTime": "2024-06-25T10:00:00Z",
            "visit": {"topCandidate": {"placeLocation": "37.3,127.3"}},
        },
        {
            "startTime": "2024-07-05T10:00:00Z",
            "visit": {"topCandidate": {"placeLocation": "37.4,127.4"}},
        },
    ]

    # Select period from June 10 to June 20
    points = extract_timeline_points(
        data, start_date=date(2024, 6, 10), end_date=date(2024, 6, 20)
    )
    assert [(p["lat"], p["lon"]) for p in points] == [(37.2, 127.2)]


def test_title_template_expansion():
    assert resolve_title_template("{year} Trips", year_label="2024", name="Alice") == "2024 Trips"
    assert resolve_title_template("{name}'s {year} Journey", year_label="2024", name="Alice") == "Alice's 2024 Journey"
    assert resolve_title_template("", fallback="My Trips") == "My Trips"


def test_distance_formatting():
    assert format_distance(100.0, "km") == "100.0 km"
    assert format_distance(100.0, "mi") == "62.1 mi"


def test_shared_platform_parity_fixture():
    root = Path(__file__).parents[1] / "test-fixtures"
    data = json.loads((root / "platform-parity-sample.json").read_text(encoding="utf-8"))
    expected = json.loads((root / "platform-parity-expected.json").read_text(encoding="utf-8"))
    points = extract_timeline_points(data)
    assert len(points) == expected["pointCount"]
    assert [point["lat"] for point in points] == expected["latitudes"]
    assert points[0]["dt"].isoformat().replace("+00:00", "Z") == expected["firstInstant"]
    assert points[-1]["dt"].isoformat().replace("+00:00", "Z") == expected["lastInstant"]


def test_mixed_zones_preserve_order_but_check_absolute_coverage_independently():
    visit = {"startTime": "2026-01-01T10:00:00Z", "endTime": "2026-01-01T11:00:00Z",
             "visit": {"topCandidate": {"placeLocation": "35,129"}}}
    path = {"timelinePath": [
        {"time": "2026-01-01T12:00:00Z", "point": "36,129"},
        {"time": "2026-01-01T10:30:00Z", "point": "37,129"},
        {"time": "2026-01-01T10:20:00", "point": "38,129"},
        {"time": "2026-01-01T10:00:00Z", "point": "39,129"},
        {"time": "2026-01-01T09:59:00Z", "point": "40,129"},
    ]}
    assert [p["lat"] for p in extract_timeline_points([visit, path])] == [35, 36, 38, 40]
