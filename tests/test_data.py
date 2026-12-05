from avalanche_detector.data import ImageRecord, calibration_records, class_from_member


def test_class_from_member() -> None:
    assert class_from_member("images/none/photo.jpg") == 0
    assert class_from_member("images/glide/photo.jpg") == 1
    assert class_from_member("images/loose/photo.jpg") == 2
    assert class_from_member("images/slab/photo.jpg") == 3
    assert class_from_member("__MACOSX/images/slab/photo.jpg") is None
    assert class_from_member("images/slab/readme.txt") is None
    assert class_from_member("other/slab/photo.jpg") is None


def test_calibration_records_are_balanced() -> None:
    records = [
        ImageRecord(member=f"images/slab/{index}.jpg", stem=f"slab-{index}", label=3)
        for index in range(10)
    ]
    selected = calibration_records(records, per_class=3)
    assert len(selected) == 3
    assert all(record.label == 3 for record in selected)
